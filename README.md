# Smart Reach-Out

A dynamic, full-stack web platform built to support farmers with pertinent agricultural resources, real-time weather and market insights, government schemes, verified expert Q&A, and community collaboration—complete with a **Google Sites embed mode**.

## Features

- **Home & Live Dashboard**: Editorial hero, live community metrics, urgent alert banner, quick-access tiles, featured guides, and latest discussions.
- **Resource & Knowledge Hub**: Searchable, filterable library (by category, season, and saved bookmarks) with full readable guides, key field takeaways, print view, view/upvote counters, and a **Contribute Resource** form.
- **Weather & Field Advisory**: Selectable Indian farming districts with live **Open-Meteo** forecasts (and automatic offline fallback), 5-day outlook, and actionable spraying/irrigation/disease advisories.
- **Crop Calendar & Advisory**: Searchable crop cards (Paddy, Wheat, Cotton, Tomato, Maize, Groundnut, Mustard, Chilli) with sowing windows, ideal soil, water needs, pests, and recommended remedies.
- **Mandi Prices & Government Schemes**: Searchable commodity price board with trend indicators, a **Report Local Price** form, and a curated directory of farmer schemes (PM-KISAN, PMFBY, KCC, PMKSY, PM-KUSUM, Soil Health Card, e-NAM).
- **Community Forum & Equipment Sharing**:
  - Categorized discussion threads with search, sorting, upvoting, replies, and "Mark helpful" badges.
  - Peer-to-peer **Equipment Sharing** board to list idle tractors/sprayers/tools and submit share requests.
- **Ask an Agricultural Expert**: Structured Q&A desk where farmers submit crop issues and advisors publish verified answers.
- **Alerts & Community Events**: Weather/pest alerts, soil testing camps, workshops, and Krishi Melas with live RSVP / acknowledgement tracking.
- **Multi-Language UI**: Instant switcher for **English**, **हिन्दी (Hindi)**, and **తెలుగు (Telugu)**.
- **Lightweight Authentication**: Register/login with hashed passwords (`crypto.scrypt`), session tokens, and one-click demo accounts.
- **Google Sites Embed Ready**: Clean `?embed=true` mode, in-app embed snippet modal, `google-sites-embed.html`, and [GOOGLE_SITES_GUIDE.md](./GOOGLE_SITES_GUIDE.md).

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS v4, Lucide React
- **Backend**: Node.js, Express 4, Helmet (iframe-enabled for Google Sites), CORS
- **Storage**: Atomic JSON database (`server/data/db.json`, auto-seeded on first start)
- **Testing**: Node built-in test runner (`node:test` + `node:assert`)

## Quick Start

```bash
# 1. Install dependencies
npm install
npm --prefix client install

# 2. Build the frontend
npm run build

# 3. Start the full-stack server (http://localhost:3000)
npm start
```

For development with hot reload (Vite on `:5173`, Express API on `:3000`):

```bash
npm run dev
```

Run automated API tests:

```bash
npm test
```

Reset seed data:

```bash
npm run seed
```

> **Windows PowerShell note:** If script execution is disabled (`npm.ps1` error), use `npm.cmd` in place of `npm` (e.g., `npm.cmd run build`, `npm.cmd start`, `npm.cmd test`).

## Creating Staff Accounts (Server-Only CLI)

There is **no public signup endpoint** for `expert` or `coordinator` accounts. Public registration always creates an unverified `farmer`.

To create a verified staff account locally, run:

```bash
npm run create-staff
```

It prompts interactively for role (`expert` or `coordinator`), name, email, optional specialty/hub, and a **hidden password** (minimum 8 characters, never passed as a CLI flag and never logged).

> **Render free tier:** Free web services do not include **Render → Shell**. Instead, run `create-staff` from your local PC using Render's **External Database URL** (see step 4 below).

## Demo Mode (`DEMO_MODE`)

Demo mode is **disabled by default**. When `DEMO_MODE=true`, **only** a single farmer demo account (`ravi@smartreachout.org`) is seeded and only the farmer demo button appears in the Sign In modal. No staff accounts or staff passwords are stored in the repository or docs.

```powershell
$env:DEMO_MODE="true"
node server/seed.js --force
node server/index.js
```

> **Production note:** `node server/seed.js --force` automatically refuses to run when `NODE_ENV=production`.

## Deploying to Render

This repository includes [render.yaml](./render.yaml) (a Render Blueprint) for one-click setup with a managed Postgres database.

1. Push the repository to GitHub/GitLab.
2. In Render, click **New → Blueprint** and select the repo (or create a Web Service + Postgres manually).
3. Configure these environment variables on the Web Service:

| Variable | Required | Value / Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `production` |
| `DATABASE_URL` | Yes | Internal Postgres connection string from Render (triggers Postgres + migrations; local dev without it uses `server/data/db.json`) |
| `DEMO_MODE` | Yes | `false` (keep disabled in production; set `true` only if you want the single demo farmer account) |
| `PORT` | Auto | Provided automatically by Render (defaults to `3000`) |
| `RATE_LIMIT_AUTH_MAX` | Optional | Max login/signup requests per 15 min per IP (default `20`) |
| `RATE_LIMIT_POST_MAX` | Optional | Max write/POST requests per 15 min per IP (default `60`) |

- **Build command:** `npm install && npm --prefix client install --include=dev && npm run build` *(the `--include=dev` flag is required so Vite and Tailwind are installed when `NODE_ENV=production`)*
- **Start command:** `npm run migrate && npm start`
- **Health check path:** `/api/health` — after deploy, verify it returns `"storage":"postgres"`.
- **Create staff accounts (Render free tier has no Shell):** Copy your **External Database URL** from the Render Postgres dashboard and run this from your local PC (use `npm.cmd` if PowerShell blocks `npm.ps1`):
  ```powershell
  $env:DATABASE_URL = "<external-url>?sslmode=require"
  npm.cmd run create-staff
  Remove-Item Env:DATABASE_URL
  ```
- **Render free-tier notes:**
  - The free web service spins down after **15 minutes of inactivity** and takes ~1 minute to wake up — open it a few minutes before a demo.
  - The free Postgres database **expires after 30 days** (data deleted 14 days later) with no backups — upgrade or use another managed Postgres host (e.g., Neon/Supabase) if you need it longer.
