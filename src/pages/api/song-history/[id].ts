// Lightweight endpoint the drawer calls on demand instead of
// loading all history for all songs on initial page load.
import type { APIRoute } from 'astro';
import { getSession } from 'auth-astro/server';

export const GET: APIRoute = async ({ params, request }) => {
  const session = await getSession(request);
  if (!session) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const { id } = params;

  const query = `
    query GetSongHistory($id: uuid!) {
      worship_songs_library_by_pk(id: $id) {
        setlist_items(order_by: { service: { date: desc } }, limit: 10) {
          key
          lead_singer
          service {
            date
          }
        }
      }
    }
  `;

  try {
    const response = await fetch(import.meta.env.HASURA_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hasura-admin-secret': import.meta.env.HASURA_ADMIN_SECRET,
      },
      body: JSON.stringify({ query, variables: { id } }),
    });

    const json = await response.json();
    const items = json.data?.worship_songs_library_by_pk?.setlist_items ?? [];

    const history = items.map((item: any) => ({
      date: item.service?.date ?? 'Unknown',
      key: item.key ?? 'Unknown',
      lead_singer: item.lead_singer ?? 'Unassigned',
    }));

    return new Response(JSON.stringify(history), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to fetch history' }), { status: 500 });
  }
};