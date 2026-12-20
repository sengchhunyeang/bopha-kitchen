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
| `npm test` | Unit tests (order + stock alert rules) |

## Environment variables

| Name | Used for |
|---|---|
| `GEMINI_API_KEY` | "Ask the menu" AI assistant |
| `ADMIN_PASSWORD` | Log in to `/admin` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Low-stock alerts (server only) |
| `CRON_SECRET` | Protects the daily-report cron endpoint |
| `DATABASE_URL` (+ `DATABASE_URL_UNPOOLED`) | Neon Postgres: menu & restaurant info |
| `AWS_*` locally / `NEON_S3_*` on Vercel | Neon Object Storage: uploaded images |

## Admin password

Starts as `ADMIN_PASSWORD` from `.env` / Vercel. In `/admin` → **ព័ត៌មានហាង** →
**ប្តូរពាក្យសម្ងាត់** you can change it (current password + new one, min 6
characters). The new one is stored in Postgres (`admin_settings`, scrypt hash,
never plain text) and replaces the env password. Forgot it? Run
`npm run admin:reset-password` (with `.env` pointing at that database) to go back
to `ADMIN_PASSWORD`. 10 wrong passwords from one IP → locked for 10 minutes.

## Stock & Telegram low-stock alerts

Admin → **ស្តុក** tab: per product **នៅសល់** (remaining), **កម្រិតជូនដំណឹង**
(alert threshold), **ស្ថានភាព** (status) and **បន្ថែមរហ័ស** (−1 sold, +5/+10/+20).
Changes save instantly to the `stock` table.

| Status | Rule |
|---|---|
| គ្រប់គ្រាន់ (green) | remaining > threshold |
| ជិតអស់ (orange) | 0 < remaining ≤ threshold |
| អស់ស្តុក (red) | remaining = 0 |

The **server** sends a Telegram message only when stock crosses from above the
threshold to at/below it, and once more when it hits 0. Restocking above the
threshold resets the `lowAlertSent` / `outAlertSent` flags. If Telegram fails,
the stock change is still saved, the admin sees a toast, and the flag is cleared
so the next change retries. Rules live in `src/utils/stock.ts` (tested in
`src/utils/stock.test.ts`, run `npm test`).

### Set up the bot

1. In Telegram, open **@BotFather** → `/newbot` → pick a name → copy the
   **token** (`123456789:AA...`).
2. Get the **chat id**: send any message to your bot (or add the bot to a group
   and send a message there), then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `"chat":{"id": ...}`
   (groups start with `-`).
3. Put both in `.env` locally, and in Vercel → Settings → Environment Variables:
   ```
   TELEGRAM_BOT_TOKEN=123456789:AA...
   TELEGRAM_CHAT_ID=123456789
   ```
4. Restart / redeploy, open `/admin` → ស្តុក → **ផ្ញើសារសាកល្បង** (send test).
   **📋 សង្ខេបប្រចាំថ្ងៃ** sends all Low / Out-of-stock products in one message.

### Automatic daily Excel report

Every day at **17:00 (5:00 PM) Phnom Penh time** (`0 10 * * *` UTC in
`vercel.json` `crons`), Vercel calls `GET /api/cron/daily-report`, which sends
an Excel file `bopha-kitchen-stock-YYYY-MM-DD.xlsx` to the Telegram group, with
the counts in the caption. Sheet **សង្ខេប** = summary (OK / Low / Out / not
tracked, total stock value); sheet **ស្តុក** = every product, out-of-stock first,
with colored status, price and stock value (built in `server/report.ts`).
In Admin → ស្តុក: **📊 ផ្ញើ Excel** sends it now, **ទាញយក Excel** downloads it.
The cron only runs on the **production** Vercel
deployment and needs `CRON_SECRET` set in Vercel (Vercel sends it as
`Authorization: Bearer <CRON_SECRET>`; other callers get 401). To change the
time, edit the schedule (UTC = Phnom Penh − 7h), commit and push.

Test it locally: `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/daily-report`

API (admin password in `x-admin-password` header): `GET /api/admin/stock`,
`POST /api/admin/stock/:itemId` `{ remaining? , delta? , threshold? }`,
`POST /api/notify` `{ type: "low"|"out"|"test", name, remaining, threshold }`,
`POST /api/admin/stock-summary`, `POST /api/admin/stock-report` (Excel to Telegram), `GET /api/admin/stock-report.xlsx` (download).

### Database backup to Telegram

Every day at 17:00 (same cron as the Excel report) the bot also sends
`bopha-kitchen-backup-YYYY-MM-DD-HHMM.json.gz` to the group: all rows of
`site_data` (menu + restaurant info) and `stock`. Admin → Stock →
**💾 Backup ទៅ Telegram** sends one now.

Not in the backup: the admin password hash (never posted to a chat) and
uploaded images (they live in the Neon bucket).

Restore a file downloaded from Telegram:

```bash
npm run db:restore -- path/to/bopha-kitchen-backup-....json.gz        # dry run: shows contents + target
npm run db:restore -- path/to/bopha-kitchen-backup-....json.gz --yes  # replaces menu/info + stock
```

It writes to the `DATABASE_URL` in `.env`. Restore into a Neon dev branch first
and check the site before restoring production.

## Backend: Neon

`neon.ts` declares the Neon services (Postgres + private bucket `uploads`).

- **Menu & restaurant info** live in Postgres, table `site_data` (schema in
  `db/schema.sql`). Admin "Save" writes there, so edits on the live site persist.
- **Uploaded images** go to the `uploads` bucket and are served at
  `/uploads/<file>` via a short-lived presigned redirect.
- Without Neon env vars the app falls back to `data/site-data.json` and `uploads/`.

```bash
neon deploy            # provision services in neon.ts + pull env into .env
npm run db:migrate     # create/upgrade tables (direct connection)
npm run neon:import    # one-time: copy local data/ and uploads/ into Neon
```

## Deploy (Vercel)

The repo is connected to Vercel: every `git push` to `main` deploys
automatically. `vercel.json` sets the build (`npm run build` → `dist`) and routes
`/api/*` to the serverless function in `api/index.ts`.
