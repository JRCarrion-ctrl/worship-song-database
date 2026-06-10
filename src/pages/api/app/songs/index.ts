// POST /api/app/songs — upsert one song mirrored from the worship app.
// Keyed on firestore_id (unique). Only app-owned columns are ever updated;
// database-curated fields (spotify, youtube, apple_music, ccli_number,
// time_signature, themes, scriptures, last_played) are never touched.
// Re-syncing an archived song un-archives it (archived_at reset to null).
import type { APIRoute } from 'astro';
import { requireAppUser, requireRole, AuthError } from '../../../../lib/appAuth';
import { fetchHasura } from '../../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../../lib/cors';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const MUTATION = `
  mutation UpsertAppSong($object: worship_songs_library_insert_input!) {
    insert_worship_songs_library_one(
      object: $object
      on_conflict: {
        constraint: songs_library_firestore_id_key
        update_columns: [title, artist, language, original_key, bpm, chord_chart, updated_at, archived_at]
      }
    ) {
      id
    }
  }
`;

// Whitelist + light validation of the app payload → Hasura insert object.
export function buildSongObject(body: any): { object?: Record<string, unknown>; error?: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid JSON body' };
  if (typeof body.firestore_id !== 'string' || !body.firestore_id.trim()) {
    return { error: 'firestore_id is required' };
  }
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
  const bpm = typeof body.bpm === 'number' && Number.isFinite(body.bpm) ? body.bpm : null;
  const chord_chart = body.chord_chart && typeof body.chord_chart === 'object' ? body.chord_chart : null;
  return {
    object: {
      firestore_id: body.firestore_id.trim(),
      title: str(body.title) || 'Untitled',
      artist: str(body.artist),
      language: str(body.language),
      original_key: str(body.original_key),
      bpm,
      chord_chart,
      updated_at: str(body.updated_at) || new Date().toISOString(),
      archived_at: null,
    },
  };
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const user = await requireAppUser(request);
    requireRole(user, ['super_admin', 'admin', 'song_manager']);

    const body = await request.json().catch(() => null);
    const { object, error } = buildSongObject(body);
    if (error) return json(request, { error }, { status: 400 });

    const data = await fetchHasura(MUTATION, { object });
    return json(request, { ok: true, id: data?.insert_worship_songs_library_one?.id });
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
