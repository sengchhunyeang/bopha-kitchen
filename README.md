# Bopha Kitchen · ផ្ទះបាយ បុប្ផា

Website for a modern Khmer kitchen & cafe in Phnom Penh: menu (Khmer/English),
cart with order via Telegram, an AI "Ask the menu" assistant (Gemini), and an
admin panel at `/admin` for editing dishes, prices and restaurant info.

Built with React + Vite + Tailwind, and an Express API (`server/app.ts`).

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env     # then put your real values in .env
npm run dev              # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the site + API locally |
| `npm run build` | Build the site into `dist/` |
| `npm run lint` | Type-check |

## Environment variables

| Name | Used for |
|---|---|
| `GEMINI_API_KEY` | "Ask the menu" AI assistant |
| `ADMIN_PASSWORD` | Log in to `/admin` |

## Edit the menu

- **Admin panel:** open `/admin`, log in, edit, press Save. Saved to
  `data/site-data.json`; uploaded images go to `uploads/`.
- **In code:** `src/data/menu.js` holds the default menu and restaurant info.

> On Vercel the file system is read-only, so **saving in the admin panel works
> only on your computer**. To update the live site: run `npm run dev`, edit in
> `/admin`, press Save, then commit and push (`data/` and `uploads/` are
> committed on purpose).

## Deploy (Vercel)

The repo is connected to Vercel: every `git push` to `main` deploys
automatically. `vercel.json` sets the build (`npm run build` → `dist`) and routes
`/api/*` to the serverless function in `api/index.ts`.
