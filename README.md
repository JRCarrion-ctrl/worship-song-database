# CCF Worship Song Database

A fast, mobile-first worship planning web application and API built with **SvelteKit**, **Tailwind CSS v4**, **Auth.js (Zitadel OIDC)**, and **Hasura GraphQL**, deployed on **Cloudflare Workers**.

It serves two purposes:
1. **Web Workspace** for worship leaders and team members on phones, tablets, and laptops.
2. **Backend API** for the church **Flutter mobile app**, sharing the same Zitadel authentication and Hasura database.

---

## Features

- **Master Song Library (`/`)**
  - Instant client-side search (title/artist), language filter, theme filter, rotation readiness filter, and sorting.
  - Paginated rendering (30 items per page) with responsive mobile cards and a desktop table.
  - Slide-over detail drawer showing themes, scriptural references, streaming links, and lazy-loaded service history.
- **Sunday Schedule & Setlists (`/services`, `/services/[id]`)**
  - Create/edit/delete services with smart next-Sunday defaults.
  - Reorder setlists via drag-and-drop (desktop) or Up/Down controls (mobile) using a single batch GraphQL mutation.
- **Song Picker & Rotation Planner (`/planner`)**
  - Surfaces songs ready for rotation based on cooldown days since last played, themes, and language.
  - Build a draft setlist and create a new service directly from the picker.
- **Flutter-Ready REST API (`/api/*`)**
  - Supports both browser session cookies and `Authorization: Bearer <zitadel_token>` headers.

---

## Tech Stack

- **Framework:** SvelteKit 2 + Svelte 5 (Runes)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Adapter / Hosting:** `@sveltejs/adapter-cloudflare` (Cloudflare Workers)
- **Authentication:** `@auth/sveltekit` + Zitadel OIDC (`worship_edit` role for admin mutations)
- **Database:** Hasura GraphQL
- **Validation:** Zod

---

## Project Structure

```text
src/
├── auth.ts                          # Auth.js + Zitadel OIDC configuration
├── hooks.server.ts                  # Resolves web session or Flutter Bearer token
├── app.d.ts                         # Locals & Cloudflare Platform bindings
├── lib/
│   ├── types.ts                     # Shared TypeScript interfaces
│   ├── utils/songs.ts               # Rotation badges, date formatting, Bible books
│   ├── components/
│   │   ├── SongDrawer.svelte        # Slide-over song details & service history
│   │   └── SongModal.svelte         # Add/Edit song modal
│   └── server/
│       ├── env.ts                   # Unified Cloudflare/Node env helper
│       ├── hasura.ts                # Hasura GraphQL client & queries
│       └── schemas.ts               # Zod request validation schemas
└── routes/
    ├── +layout.svelte               # Responsive top nav + mobile bottom bar
    ├── +page.svelte                 # Master Song Library
    ├── services/+page.svelte        # Sunday Schedule
    ├── services/[id]/+page.svelte   # Setlist Editor
    ├── planner/+page.svelte         # Song Picker & Rotation Planner
    └── api/                         # JSON API endpoints (see docs/FLUTTER_INTEGRATION.md)
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development and configure secrets in Cloudflare Workers for production:

| Variable | Description |
| :--- | :--- |
| `HASURA_ENDPOINT` | Hasura GraphQL endpoint URL |
| `HASURA_ADMIN_SECRET` | Hasura admin secret (server-side only) |
| `ZITADEL_CLIENT_ID` | Zitadel OIDC client ID |
| `ZITADEL_CLIENT_SECRET` | Zitadel OIDC client secret |
| `ZITADEL_ISSUER` | Zitadel issuer URL (also used to verify Flutter Bearer tokens) |
| `AUTH_SECRET` | Random 32+ byte secret for Auth.js session signing |
| `AUTH_TRUST_HOST` | Set to `true` behind Cloudflare / reverse proxies |
| `AUTH_URL` | Canonical app URL (e.g. `http://localhost:5173` locally) |

---

## Commands

```sh
# Install dependencies
npm install

# Start local dev server
npm run dev

# Typecheck Svelte & TypeScript
npm run check

# Build for Cloudflare Workers
npm run build

# Preview Cloudflare build locally
npm run preview

# Deploy to Cloudflare Workers
npm run deploy
```

---

## Documentation

- [Flutter App Integration Guide](docs/FLUTTER_INTEGRATION.md) — Authentication flow, role permissions, and full REST API reference for the church Flutter app.
