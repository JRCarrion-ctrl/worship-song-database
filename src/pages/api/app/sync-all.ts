// POST /api/app/sync-all — bulk backfill from the worship app's Admin Panel.
// Body: { songs: [...], teamMembers: [...] } (the app chunks songs at 50).
// Upserts use the same constraints/whitelists as the single-item endpoints.
import type { APIRoute } from 'astro';
import { requireAppUser, requireRole, AuthError } from '../../../lib/appAuth';
import { fetchHasura } from '../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../lib/cors';
import { buildSongObject } from './songs/index';
import { buildMemberObject } from './team-members/index';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const SONGS_MUTATION = `
  mutation BulkUpsertAppSongs($objects: [worship_songs_library_insert_input!]!) {
    insert_worship_songs_library(
      objects: $objects
      on_conflict: {
        constraint: songs_library_firestore_id_key
        update_columns: [title, artist, language, original_key, bpm, chord_chart, updated_at, archived_at]
      }
    ) {
      affected_rows
    }
  }
`;

const MEMBERS_MUTATION = `
  mutation BulkUpsertAppTeamMembers($objects: [worship_team_members_insert_input!]!) {
    insert_worship_team_members(
      objects: $objects
      on_conflict: {
        constraint: team_members_firestore_id_key
        update_columns: [name, email, phone, instruments, roles, worship_role, notes, updated_at]
      }
    ) {
      affected_rows
    }
  }
`;

const MAX_ITEMS = 200;

export const POST: APIRoute = async ({ request }) => {
  try {
    const user = await requireAppUser(request);
    requireRole(user, ['super_admin', 'admin']);

    const body: any = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json(request, { error: 'Invalid JSON body' }, { status: 400 });

    const rawSongs: any[] = Array.isArray(body.songs) ? body.songs : [];
    const rawMembers: any[] = Array.isArray(body.teamMembers) ? body.teamMembers : [];
    if (rawSongs.length > MAX_ITEMS || rawMembers.length > MAX_ITEMS) {
      return json(request, { error: `Too many items in one request (max ${MAX_ITEMS})` }, { status: 400 });
    }

    const songObjects = rawSongs.map(buildSongObject).filter((r) => r.object).map((r) => r.object);
    const memberObjects = rawMembers.map(buildMemberObject).filter((r) => r.object).map((r) => r.object);

    let songsAffected = 0;
    let membersAffected = 0;
    if (songObjects.length > 0) {
      const data = await fetchHasura(SONGS_MUTATION, { objects: songObjects });
      songsAffected = data?.insert_worship_songs_library?.affected_rows || 0;
    }
    if (memberObjects.length > 0) {
      const data = await fetchHasura(MEMBERS_MUTATION, { objects: memberObjects });
      membersAffected = data?.insert_worship_team_members?.affected_rows || 0;
    }

    return json(request, {
      ok: true,
      songs: songObjects.length,
      teamMembers: memberObjects.length,
      songsAffected,
      membersAffected,
      skipped: rawSongs.length - songObjects.length + (rawMembers.length - memberObjects.length),
    });
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
