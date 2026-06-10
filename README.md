# worship-song-database

CCF Worship song database — Astro + Cloudflare Workers UI over a Hasura
(Postgres) backend. Zitadel login; the `worship_edit` role unlocks editing.

## Worship App Integration

The CCF worship app (React + Firebase) mirrors its songs — including full
chord charts — and team members into this database automatically, and reads
library metadata (themes, scriptures, streaming links, play history) back for
its global search and song viewer. Firebase stays the source of truth; this
database is the analysis/history mirror.

**Endpoints (all under `/api/app/`, CORS-enabled, Firebase-ID-token auth):**

| Endpoint | Method | Who | Purpose |
|----------|--------|-----|---------|
| `/api/app/library` | GET | any org member | full library metadata (no chord charts) |
| `/api/app/songs` | POST | song managers/admins | upsert one song (keyed on `firestore_id`) |
| `/api/app/songs/{firestoreId}` | DELETE | song managers/admins | soft-delete (sets `archived_at`) |
| `/api/app/team-members` | POST | admins | upsert one team member |
| `/api/app/team-members/{firestoreId}` | DELETE | admins | hard-delete |
| `/api/app/sync-all` | POST | admins | bulk backfill from the app's Admin Panel |

Auth: the worker verifies the Firebase ID token signature (JWKS), then reads
the caller's own `/users/{uid}` doc via the Firestore REST API to confirm
`organizationCode === ALLOWED_ORG_CODE` and check roles. See
`src/lib/appAuth.ts`.

**Setup:** see [HASURA_SETUP.md](./HASURA_SETUP.md) — SQL for the new
columns/table, Hasura tracking steps, and Cloudflare env vars
(`FIREBASE_PROJECT_ID`, `ALLOWED_ORIGINS`, `APP_BASE_URL`, secret
`ALLOWED_ORG_CODE`).

Each library row with a `firestore_id` shows a **Chart ↗** link that opens the
song's chord chart in the worship app; the app links back with
`?song=<library-id>`, which auto-opens that song's drawer here.

---

# Astro Starter Kit: Basics

```sh
npm create astro@latest -- --template basics
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
│   └── favicon.svg
├── src
│   ├── assets
│   │   └── astro.svg
│   ├── components
│   │   └── Welcome.astro
│   ├── layouts
│   │   └── Layout.astro
│   └── pages
│       └── index.astro
└── package.json
```

To learn more about the folder structure of an Astro project, refer to [our guide on project structure](https://docs.astro.build/en/basics/project-structure/).

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
