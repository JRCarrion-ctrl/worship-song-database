// src/actions/index.ts
import { defineAction, ActionError } from 'astro:actions';
import { z } from 'astro:schema';
import { getSession } from 'auth-astro/server';

async function requireAdmin(context: any) {
  const session = await getSession(context.request);
  const roles = (session?.user as any)?.roles || [];
  
  if (!session || !roles.includes('worship_edit')) {
    throw new ActionError({
      code: 'UNAUTHORIZED',
      message: 'You do not have permission to perform this action.',
    });
  }
}

// Helper function to handle Hasura requests and error states
async function fetchHasura(query: string, variables: any) {
  const response = await fetch(import.meta.env.HASURA_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hasura-admin-secret': import.meta.env.HASURA_ADMIN_SECRET,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new ActionError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Network response from Hasura was not ok',
    });
  }

  const result = await response.json();

  if (result.errors) {
    console.error('Hasura Error:', JSON.stringify(result.errors, null, 2));
    throw new ActionError({
      code: 'BAD_REQUEST',
      message: result.errors[0]?.message || 'A database error occurred.',
    });
  }

  return result.data;
}

export const server = {
  // --- 1. Action for worship.songs_library ---
  addSong: defineAction({
    input: z.object({
      title: z.string(),
      firestore_id: z.string().optional().nullable(),
      artist: z.string().optional().nullable(),
      language: z.string().optional().nullable(),
      last_played: z.string().optional().nullable(), // ISO date string mapping to 'date'
      original_key: z.string().optional().nullable(),
      time_signature: z.string().optional().nullable(),
      bpm: z.number().optional().nullable(),
      ccli_number: z.string().optional().nullable(),
      spotify: z.string().optional().nullable(),
      youtube: z.string().optional().nullable(),
      apple_music: z.string().optional().nullable(),
    }),
    handler: async (input, context) => {
      await requireAdmin(context); // Ensure only admins can add songs
      const query = `
        mutation InsertSong($object: worship_songs_library_insert_input!) {
          insert_worship_songs_library_one(object: $object) {
            id
            title
          }
        }
      `;
      return await fetchHasura(query, { object: input });
    },
  }),

  // --- Action to UPDATE a song ---
  updateSong: defineAction({
    input: z.object({
      id: z.string().uuid(), // ID is required to know which song to update
      title: z.string().optional(),
      artist: z.string().optional().nullable(),
      language: z.string().optional().nullable(),
      bpm: z.number().optional().nullable(),
      original_key: z.string().optional().nullable(),
      time_signature: z.string().optional().nullable(),
      ccli_number: z.string().optional().nullable(),
      spotify: z.string().optional().nullable(),
      youtube: z.string().optional().nullable(),
      apple_music: z.string().optional().nullable(),
      last_played: z.string().optional().nullable(),
    }),
    handler: async (input, context) => {
      await requireAdmin(context); // Ensure only admins can edit songs
      // Separate the ID from the rest of the fields we want to update
      const { id, ...updates } = input;
      
      const query = `
        mutation UpdateSong($id: uuid!, $updates: worship_songs_library_set_input!) {
          update_worship_songs_library_by_pk(pk_columns: { id: $id }, _set: $updates) {
            id
            title
          }
        }
      `;
      return await fetchHasura(query, { id, updates });
    },
  }),

  // --- Action to DELETE a song ---
  deleteSong: defineAction({
    input: z.object({
      id: z.string().uuid(),
    }),
    handler: async (id, context) => {
      await requireAdmin(context); // Ensure only admins can delete songs
      const query = `
        mutation DeleteSong($id: uuid!) {
          delete_worship_songs_library_by_pk(id: $id) {
            id
            title
          }
        }
      `;
      return await fetchHasura(query, { id });
    },
  }),

  // --- 2. Action for worship.services ---
  createService: defineAction({
    input: z.object({
      date: z.string(), 
      service_type: z.string(), 
      livestream_url: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      song_ids: z.array(z.string()).optional(), // <-- NEW: Accept an array of IDs
    }),
    handler: async (input, context) => {
      await requireAdmin(context); 
      
      const { song_ids, ...serviceData } = input;
      const object: any = { ...serviceData };

      // If songs were selected, structure them for a nested Hasura insert
      if (song_ids && song_ids.length > 0) {
        object.setlist_items = {
          data: song_ids.map((id, index) => ({
            song_id: id,
            position: index + 1 // Auto-assign sequential positions
          }))
        };
      }

      const query = `
        mutation CreateService($object: worship_services_insert_input!) {
          insert_worship_services_one(object: $object) {
            id
            date
            service_type
          }
        }
      `;
      return await fetchHasura(query, { object });
    },
  }),

  // --- Action to UPDATE a service ---
  updateService: defineAction({
    input: z.object({
      id: z.string().uuid(),
      date: z.string().optional(),
      service_type: z.string().optional(),
      livestream_url: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    }),
    handler: async (input, context) => {
      await requireAdmin(context); // Ensure only admins can update services
      const { id, ...updates } = input;
      const query = `
        mutation UpdateService($id: uuid!, $updates: worship_services_set_input!) {
          update_worship_services_by_pk(pk_columns: { id: $id }, _set: $updates) {
            id
            date
            service_type
          }
        }
      `;
      return await fetchHasura(query, { id, updates });
    },
  }),

  // --- Action to DELETE a service ---
  deleteService: defineAction({
    input: z.object({
      id: z.string().uuid(),
    }),
    handler: async (id, context) => {
      await requireAdmin(context); // Ensure only admins can delete services
      const query = `
        mutation DeleteService($id: uuid!) {
          delete_worship_services_by_pk(id: $id) {
            id
          }
        }
      `;
      return await fetchHasura(query, { id });
    },
  }),

  // --- 3. Action for worship.setlist_items ---
  addSetlistItem: defineAction({
    input: z.object({
      service_id: z.string().uuid(),
      song_id: z.string().uuid(),
      position: z.number().int(),
      key: z.string().optional().nullable(),
      lead_singer: z.string().optional().nullable(),
    }),
    handler: async (input, context) => {
      await requireAdmin(context); // Ensure only admins can add setlist items
      const query = `
        mutation AddSetlistItem($object: worship_setlist_items_insert_input!) {
          insert_worship_setlist_items_one(object: $object) {
            id
            position
            key
          }
        }
      `;
      return await fetchHasura(query, { object: input });
    },
  }),

  // --- Action to UPDATE a setlist item ---
  updateSetlistItem: defineAction({
    input: z.object({
      id: z.string().uuid(),
      service_id: z.string().uuid().optional(),
      song_id: z.string().uuid().optional(),
      position: z.number().int().optional(),
      key: z.string().optional().nullable(),
      lead_singer: z.string().optional().nullable(),
    }),
    handler: async (input, context) => {
      await requireAdmin(context); // Ensure only admins can edit setlist items
      const { id, ...updates } = input;
      const query = `
        mutation UpdateSetlistItem($id: uuid!, $updates: worship_setlist_items_set_input!) {
          update_worship_setlist_items_by_pk(pk_columns: { id: $id }, _set: $updates) {
            id
            position
            key
          }
        }
      `;
      return await fetchHasura(query, { id, updates });
    },
  }),

  // --- Action to DELETE a setlist item ---
  deleteSetlistItem: defineAction({
    input: z.object({
      id: z.string().uuid(),
    }),
    handler: async (id, context) => {
      await requireAdmin(context); // Ensure only admins can delete setlist items
      const query = `
        mutation DeleteSetlistItem($id: uuid!) {
          delete_worship_setlist_items_by_pk(id: $id) {
            id
          }
        }
      `;
      return await fetchHasura(query, { id });
    },
  }),
};