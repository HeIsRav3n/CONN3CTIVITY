# CONN3CTIVITY

Cinematic Web3 community landing page — Discord-centric CM network. Built with React 19, Vite, Framer Motion, and a custom radial Conn3ctor map.

## Prerequisites

- Node.js 20+
- npm

## Getting Started

1. Copy `.env.example` → `.env` and fill in values:
   - `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` — Discord OAuth + profiles
   - `NEON_DATABASE_URL` — server-side only (APIs + Discord bot). Never use a `VITE_` prefix for Neon.
   - Discord bot vars if you run the sync bot
2. Install and run:
   ```bash
   npm install
   npm run dev
   ```
   Local `/api/*` routes are served by Vite via `vite-plugin-local-api.js` (needs `NEON_DATABASE_URL`).

## Live data architecture

| Data | Writer | Reader |
|------|--------|--------|
| Server stats, Conn3ctors map, MVC | Discord bot **and** `/api/*` live pull (every ~45s while the site is used) plus daily Vercel cron `/api/sync` | Frontend via **`/api/stats`**, **`/api/conn3ctors`**, **`/api/mvc`** (polls every 5s) |
| Auth + profiles | Supabase Auth | Supabase client |
| MVC enrichment (CM type, services, etc.) | Profile upserts in Supabase | MVC section merges Neon winner + `profiles` row |
| Detectivity threats | `npm run update-scammers` → `scammers.json` | Static import (redeploy to refresh) |

Set `DISCORD_BOT_TOKEN` + `NEON_DATABASE_URL` on Vercel so the website keeps pulling Discord → Neon even if the bot host is down. Optional `CRON_SECRET` authenticates `GET /api/sync`. Keep `discord-bot.cjs` running for instant Gateway events (joins/leaves/roles).

### Discord bot deploy (Docker)

The bot has a deploy manifest now: [`Dockerfile`](Dockerfile).

```bash
docker build -t conn3ctivity-bot .
docker run -d --name conn3ctivity-bot --restart unless-stopped \
  --env-file .env -p 3001:3001 conn3ctivity-bot
```

The image runs `node discord-bot.cjs` with `--omit=dev` (the bot's runtime
deps `pg`, `ws`, `dotenv` live in `dependencies` for this reason). The bot
serves `GET /healthz` when `HEALTH_PORT` is set (3001 in the image) and the
Docker `HEALTHCHECK` polls it, so a dead gateway process is noticed and the
container is restarted instead of silently leaving the Realtime mirrors
stale. Without `HEALTH_PORT` the bot behaves exactly as before.

### Security notes

- **Content-Security-Policy** is set in [`vercel.json`](vercel.json). The
  two scripts that used to be inline in `index.html` (welcome-audio boot,
  fatal error handler) live in `public/boot.js` and
  `public/error-handler.js` so `script-src 'self'` holds. Allowed: Google
  Fonts, Discord CDN avatars, unavatar.io, Supabase (https + wss), Vercel
  Analytics, same-origin media.
- **Profile roles are team-managed.** The profile form no longer sends a
  `role` value, and `supabase-schema.sql` adds a `profiles_role_guard`
  trigger that drops a client-supplied role on insert and rejects role
  changes from an `authenticated` JWT. Team writes (service role / SQL
  editor) are unaffected. Telegram handles stay publicly readable on
  purpose: the map profile card displays them.
- **Error handling:** uncaught errors are console-only once the app has
  mounted; the full-page panel appears only for errors during initial
  mount and never shows a stack trace.
- **Fallback snapshot:** `src/data/serverInsights.json` is only the initial
  value until the live `/api/stats` fetch lands. Refresh it with
  `node fetchDiscordMap.cjs` (needs `DISCORD_BOT_TOKEN` + `DISCORD_GUILD_ID`
  in `.env`); the numbers in it must never be hand-edited.

### One-shot map sync

```bash
node fetchDiscordMap.cjs
```

### Scammer snapshot

```bash
npm run update-scammers
```

### Profiles schema

Run the `profiles` section of [`supabase-schema.sql`](supabase-schema.sql) in the Supabase SQL editor.

## Deploy (Vercel)

1. Set project env vars: `NEON_DATABASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
2. Add your production + preview origins to Supabase Auth redirect URLs (OAuth uses `window.location.origin`)
3. Push to `main` — Vite build + `/api` serverless functions deploy together

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Vite + local `/api` |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest smoke tests |
| `npm run update-scammers` | Refresh Detectivity JSON |
| `npm run bot` | Discord gateway bot (Neon + Supabase Realtime mirror) |
| `docker build -t conn3ctivity-bot .` | Bot container image (see above) |
| `npm run seed:live` | One-shot Neon → Supabase live table seed |

## Stack

- React 19 + Vite 8
- Tailwind CSS v4
- Framer Motion + Lenis
- Custom 2D radial bubble map (`RadialBubbleMap`)
- Numbered chapters (01 About → 07 Connect) with mono metadata, mega-menu
  nav, one-sentence hero, one primary CTA, and a single scroll-reactive
  atmosphere layer; heavy sections load as lazy chunks (main JS ~397 kB)
- Neon Postgres (API source of truth for Discord data)
- Supabase (Auth / profiles / Realtime live mirrors)
- Vercel Analytics

## Realtime

The site subscribes to Supabase Realtime on `server_stats`, `conn3ctors`, `mvc_profile`, and `profiles`.
Keep `discord-bot.cjs` running with `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` so Discord events dual-write to Neon and Supabase.
