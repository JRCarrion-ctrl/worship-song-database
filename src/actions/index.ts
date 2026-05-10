// src/actions/index.ts
import { defineAction } from 'astro:actions';
import { z } from 'astro:schema';

export const server = {
  addSong: defineAction({
    input: z.object({
      title: z.string(),
      artist: z.string().optional().nullable(),
      language: z.string().optional().nullable(),
      bpm: z.number().optional().nullable(), // BPM is numeric in your DB
      firestore_id: z.string().optional().nullable(),
      last_played: z.string().optional().nullable(), // ISO date string
      original_key: z.string().optional().nullable(),
      time_signature: z.string().optional().nullable(),
      spotify: z.string().optional().nullable(),
      youtube: z.string().optional().nullable(),
      apple_music: z.string().optional().nullable(),
      ccli_number: z.string().optional().nullable(),
    }),
    handler: async (input) => {
      const query = `
        mutation InsertSong($object: worship_songs_library_insert_input!) {
          insert_worship_songs_library_one(object: $object) {
            id
          }
        }
      `;

      const response = await fetch(import.meta.env.HASURA_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hasura-admin-secret': import.meta.env.HASURA_ADMIN_SECRET,
        },
        body: JSON.stringify({
          query,
          variables: { object: input }, // We can pass the whole 'input' object now
        }),
      });

      const result = await response.json();
      if (result.errors) console.error(JSON.stringify(result.errors, null, 2));
      return result;
    },
  }),

  createService: defineAction({
    input: z.object({
      date: z.string(),
      service_type: z.enum(['English', 'Spanish', 'Bilingual']),
      livestream_url: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    }),
    handler: async (input) => {
      const query = `
        mutation CreateService($object: worship_services_insert_input!) {
          insert_worship_services_one(object: $object) {
            id
          }
        }
      `;

      const response = await fetch(import.meta.env.HASURA_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hasura-admin-secret': import.meta.env.HASURA_ADMIN_SECRET,
        },
        body: JSON.stringify({
          query,
          variables: { object: input },
        }),
      });

      return await response.json();
    },
  }),
};