// GET /api/app/library — full song library (metadata only, no chord charts)
// for the worship app's global search and song-viewer enrichment.
// Any signed-in member of the allowed organization may read.
import type { APIRoute } from 'astro';
import { requireAppUser, AuthError } from '../../../lib/appAuth';
import { fetchHasura } from '../../../lib/hasura';
import { corsHeaders, preflight, json } from '../../../lib/cors';

export const OPTIONS: APIRoute = async ({ request }) => preflight(request);

const QUERY = `
  query AppLibrary {
    worship_songs_library(order_by: { title: asc }) {
      id
      firestore_id
      title
      artist
      language
      original_key
      time_signature
      bpm
      ccli_number
      spotify
      youtube
      apple_music
      last_played
      archived_at
      setlist_items_aggregate {
        aggregate {
          count
        }
      }
      song_themes {
        theme {
          id
          name
        }
      }
      song_scriptures {
        book
        chapter
        verse_display
      }
    }
  }
`;

export const GET: APIRoute = async ({ request }) => {
  try {
    await requireAppUser(request);
    const data = await fetchHasura(QUERY);
    const songs = (data?.worship_songs_library || []).map((song: any) => ({
      ...song,
      lifetime_plays: song.setlist_items_aggregate?.aggregate?.count || 0,
    }));
    return json(
      request,
      { generatedAt: new Date().toISOString(), songs },
      { headers: { 'Cache-Control': 'private, max-age=300' } }
    );
  } catch (e: any) {
    const status = e instanceof AuthError ? e.status : 500;
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), {
      status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
    });
  }
};
