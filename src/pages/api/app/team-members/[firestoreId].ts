// DELETE /api/app/team-members/{firestoreId} — hard-delete a mirrored team
// member (no relational history to preserve, unlike songs).
import type { APIRoute } from 'astro';
import { requireAppUser, requireRole, AuthError } from '../../../../lib/appAuth';
import { fetchHasura } from '../../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../../lib/cors';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const MUTATION = `
  mutation DeleteAppTeamMember($fid: String!) {
    delete_worship_team_members(where: { firestore_id: { _eq: $fid } }) {
      affected_rows
    }
  }
`;

export const DELETE: APIRoute = async ({ request, params }) => {
  try {
    const user = await requireAppUser(request);
    requireRole(user, ['super_admin', 'admin']);

    const fid = params.firestoreId;
    if (!fid) return json(request, { error: 'firestoreId is required' }, { status: 400 });

    const data = await fetchHasura(MUTATION, { fid });
    return json(request, { ok: true, deleted: data?.delete_worship_team_members?.affected_rows || 0 });
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
