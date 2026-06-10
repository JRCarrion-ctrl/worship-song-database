// POST /api/app/team-members — upsert one team member mirrored from the
// worship app, keyed on firestore_id (unique).
import type { APIRoute } from 'astro';
import { requireAppUser, requireRole, AuthError } from '../../../../lib/appAuth';
import { fetchHasura } from '../../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../../lib/cors';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const MUTATION = `
  mutation UpsertAppTeamMember($object: worship_team_members_insert_input!) {
    insert_worship_team_members_one(
      object: $object
      on_conflict: {
        constraint: team_members_firestore_id_key
        update_columns: [name, email, phone, instruments, roles, worship_role, notes, updated_at]
      }
    ) {
      id
    }
  }
`;

export function buildMemberObject(body: any): { object?: Record<string, unknown>; error?: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid JSON body' };
  if (typeof body.firestore_id !== 'string' || !body.firestore_id.trim()) {
    return { error: 'firestore_id is required' };
  }
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
  return {
    object: {
      firestore_id: body.firestore_id.trim(),
      name: str(body.name),
      email: str(body.email),
      phone: str(body.phone),
      instruments: Array.isArray(body.instruments) ? body.instruments : [],
      roles: Array.isArray(body.roles) ? body.roles : [],
      worship_role: str(body.worship_role),
      notes: str(body.notes),
      updated_at: str(body.updated_at) || new Date().toISOString(),
    },
  };
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const user = await requireAppUser(request);
    requireRole(user, ['super_admin', 'admin']);

    const body = await request.json().catch(() => null);
    const { object, error } = buildMemberObject(body);
    if (error) return json(request, { error }, { status: 400 });

    const data = await fetchHasura(MUTATION, { object });
    return json(request, { ok: true, id: data?.insert_worship_team_members_one?.id });
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
