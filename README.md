# Form — habit tracker PWA

A mobile-first habit tracker built to live on an iPhone home screen via
Safari's **Add to Home Screen**. Vite + React + TypeScript, Supabase
(Postgres + magic-link auth, RLS), offline-first with a service worker and
IndexedDB, deployed on Vercel.

Without Supabase env vars the app runs in **demo mode** with seeded local
data — handy for development and UI work.

## Quick start (local)

```sh
npm install
npm run dev        # demo mode until .env exists
npm test           # Vitest: stats, dates, DST, pause periods
npm run build      # type-check + production build + service worker
```

## 1. Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (free tier).
2. **SQL:** open *SQL Editor*, paste the contents of
   [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql),
   and run it. This creates `habits`, `completions`, and `pause_periods`
   with row-level security (`user_id = auth.uid()` on everything;
   `user_id` defaults to `auth.uid()` so the client never sends it).
3. **Auth:** under *Authentication → Sign In / Up*, make sure the **Email**
   provider is enabled. Magic links are the default — no password setup
   needed. Optionally disable "Confirm email" double-opt-in friction under
   the email provider settings.
4. **Redirect URLs:** under *Authentication → URL Configuration*:
   - Set **Site URL** to your Vercel domain (e.g. `https://form-yourname.vercel.app`).
   - Add to **Redirect URLs**: your Vercel domain and, for local dev,
     `http://localhost:5173`.
5. **Keys:** copy *Settings → API* → Project URL + `anon` public key into
   `.env` (see [`.env.example`](.env.example)):

   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-ANON-KEY
   ```

## 2. Deploy to Vercel

1. Push this repo to GitHub and import it in [vercel.com](https://vercel.com)
   (framework preset: **Vite** — detected automatically).
2. Add the two `VITE_SUPABASE_*` environment variables in
   *Project → Settings → Environment Variables*.
3. Deploy. [`vercel.json`](vercel.json) rewrites all routes to
   `index.html` for the SPA.
4. Add the resulting domain to Supabase's redirect URLs (step 1.4) if you
   haven't already.

## 3. Install on iPhone

1. Open the deployed URL in **Safari**.
2. Sign in with your email, tap the magic link from the email **on the
   phone** (it must open in Safari so the session lands in the right
   browser).
3. Tap **Share → Add to Home Screen**.
4. Launch from the home screen: standalone, dark status bar, safe-area
   aware. You stay signed in; the session refreshes itself.

### Troubleshooting: magic link redirects to `http://localhost:3000`

That is Supabase's **default Site URL** — it means step 1.4 hasn't been
applied to your project. The app already sends the correct
`emailRedirectTo`, but Supabase only honors it for allow-listed URLs and
otherwise falls back to the Site URL. In the dashboard, open
*Authentication → URL Configuration* and:

1. Set **Site URL** to your Vercel domain, e.g. `https://your-app.vercel.app`.
2. Add **Redirect URLs**: `https://your-app.vercel.app/**` and
   `http://localhost:5173/**` (for local dev).

New magic links take effect immediately; links already sent keep the old
redirect, so request a fresh one.

## How it works

- **Days are device-local.** Day keys (`YYYY-MM-DD`) come from local
  `Date` methods, never UTC. The IANA timezone is stored with each
  completion for audit only. "Today" refreshes when the app resumes from
  background past midnight. Weeks start Monday.
- **Stats** ([`src/lib/stats.ts`](src/lib/stats.ts), pure + unit-tested):
  a day's ratio is done/due (daily targets + weekly target ÷ 7, capped
  at 1); ≥ 80% = *in form*; the form streak is consecutive in-form days
  ending today (today counts if met, doesn't break otherwise). Heatmap
  levels: 0 for ratio 0, else `max(1, round(ratio × 5))`.
- **Pause periods** (per-habit, or global "trip mode") are skipped
  entirely: they don't break streaks, don't count toward consistency %,
  and render as dashed neutral heatmap cells. Resuming closes the period
  with yesterday's date so today counts again. Weekly habits skip weeks
  that are fully paused.
- **Offline:** the service worker precaches the app shell; habits,
  completions, and pauses snapshot into IndexedDB, so a cold launch on
  the subway shows your data. Writes apply optimistically, queue in a
  persisted outbox (coalesced per habit/day), and flush when back online
  — last write wins per `(habit_id, local_date)` via upsert.
- **Deleting a habit** archives it server-side (`archived_at`), so
  history is recoverable with SQL even though the app hides it.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm test` | Vitest run (TZ pinned to America/New_York for DST tests) |
| `npm run build` | `tsc -b` + production build + service worker |
| `npm run icons` | regenerate PWA icons from the inline SVG (sharp) |
