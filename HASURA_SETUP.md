# Hasura Setup for the Worship App Integration

One-time database changes required before the `/api/app/*` endpoints work.
Run everything in the Hasura console (**Data → SQL**), then follow the
tracking steps. Order matters.

## 0. Pre-flight: check for duplicate `firestore_id` rows

The integration upserts on a UNIQUE constraint over `firestore_id`. Adding
that constraint **fails** if duplicates already exist, so check first:

```sql
SELECT firestore_id, COUNT(*), array_agg(id)
FROM worship.songs_library
WHERE firestore_id IS NOT NULL
GROUP BY firestore_id
HAVING COUNT(*) > 1;
```

If this returns rows: for each group keep ONE row (the one with setlist
history / most recent `last_played`) and clear `firestore_id` on the rest:

```sql
-- repeat per duplicate, with the ids you decided to demote:
UPDATE worship.songs_library SET firestore_id = NULL WHERE id IN ('<loser-uuid-1>', '<loser-uuid-2>');
```

## 1. `songs_library`: new columns + unique constraint

```sql
ALTER TABLE worship.songs_library
  ADD COLUMN IF NOT EXISTS chord_chart jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- Postgres UNIQUE allows multiple NULLs, so songs without a firestore_id are
-- unaffected. A named CONSTRAINT (not a partial index) is required so Hasura
-- exposes it as an on_conflict target.
ALTER TABLE worship.songs_library
  ADD CONSTRAINT songs_library_firestore_id_key UNIQUE (firestore_id);
```

- `chord_chart` — the full chord chart from the app as JSON:
  `{ "version": 1, "lines": [{ "id", "lyrics", "chords": [{ "id", "text", "position" }] }] }`
- `archived_at` — soft-delete marker. When a song is deleted in the app the
  mirror row is archived (not deleted) so setlist/play history survives.
  Re-syncing the same song un-archives it.

## 2. New table: `team_members`

```sql
CREATE TABLE worship.team_members (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  firestore_id text NOT NULL,
  name         text,
  email        text,
  phone        text,
  instruments  jsonb NOT NULL DEFAULT '[]'::jsonb,
  roles        jsonb NOT NULL DEFAULT '[]'::jsonb,
  worship_role text,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_members_firestore_id_key UNIQUE (firestore_id)
);
```

## 3. Track everything in Hasura

1. **Data → `worship` schema → `team_members` → Track.** Confirm the GraphQL
   root fields `worship_team_members` / `insert_worship_team_members` appear
   (matches the existing `worship_` prefix convention).
2. **`songs_library` → Modify:** confirm `chord_chart`, `updated_at`,
   `archived_at` are visible. If not: **Settings → Metadata → Reload**.
3. **Verify in GraphiQL** that:
   - `insert_worship_songs_library_one`'s `on_conflict.constraint` enum now
     contains `songs_library_firestore_id_key`
   - `insert_worship_team_members_one` accepts `team_members_firestore_id_key`
4. No Hasura permission changes needed — the endpoints call Hasura
   server-side with the admin secret.

## 4. Cloudflare configuration

```bash
wrangler secret put ALLOWED_ORG_CODE   # the worship app's 9-digit org code (ask Luis)
```

Plain vars (already in `wrangler.jsonc`, adjust if domains change):

| Var | Value |
|-----|-------|
| `FIREBASE_PROJECT_ID` | `ccf-worship-4278d` |
| `ALLOWED_ORIGINS` | comma-separated origins of the worship app (incl. `http://localhost:5173` for dev) |
| `APP_BASE_URL` | the worship app URL used for the per-song "Chart ↗" deep links |

Then deploy:

```bash
npm install
npm run build
wrangler deploy
```

## 5. Activate from the worship app

In the worship app: **Admin Panel → Song Library Integration** → paste this
worker's URL → Save → Test connection → **Sync All** (initial backfill of all
songs + team members). After that, every song/team-member change in the app
mirrors here automatically.
