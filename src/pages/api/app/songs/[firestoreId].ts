// DELETE /api/app/songs/{firestoreId} — soft-delete a mirrored song.
// Sets archived_at instead of deleting the row so setlist/play history
// survives; a later re-sync of the same firestore_id un-archives it.
import type { APIRoute } from 'astro';
import { requireAppUser, requireRole, AuthError } from '../../../../lib/appAuth';
import { fetchHasura } from '../../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../../lib/cors';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const MUTATION = `
  mutation ArchiveAppSong($fid: String!) {
    update_worship_songs_library(
      where: { firestore_id: { _eq: $fid } }
      _set: { archived_at: "now()" }
    ) {
      affected_rows
    }
  }
`;

export const DELETE: APIRoute = async ({ request, params }) => {
  try {
    const user = await requireAppUser(request);
    requireRole(user, ['super_admin', 'admin', 'song_manager']);

    const fid = params.firestoreId;
    if (!fid) return json(request, { error: 'firestoreId is required' }, { status: 400 });

    const data = await fetchHasura(MUTATION, { fid });
    return json(request, { ok: true, archived: data?.update_worship_songs_library?.affected_rows || 0 });
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
