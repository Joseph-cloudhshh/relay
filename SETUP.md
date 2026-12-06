# Setup — Relay, post-Base44, on Vercel

What changed: Base44 (database, auth, Gmail connector, MFA, AI gateway) is gone.
In its place: a dedicated Supabase project, a Google OAuth flow you own, and a
plain signed-cookie session. Worker sign-in is Google-only. Admins read and
reply to a connected employee's Gmail straight from the dashboard. The app
deploys to **Vercel** (via the Nitro Vite plugin), not Cloudflare Workers.

## 1. Database — Supabase

1. In your Supabase project (`ovqarwkvyivkaleeksci`), open **SQL Editor**.
2. Paste the contents of `supabase/schema.sql` and run it. Creates `workers`,
   `invite_links`, `mailboxes`.

## 2. Google Cloud — OAuth client

You already have a client (`1082206261080-....apps.googleusercontent.com`).
Two things to check in Google Cloud Console → APIs & Services:

1. **Authorized redirect URIs** on that OAuth client must include, exactly:
   - `http://localhost:3000/api/google-callback` (local dev)
   - `https://<your-deployed-domain>/api/google-callback` (production — add
     this once you know your Cloudflare Workers URL or custom domain, then
     update `GOOGLE_REDIRECT_URI` below to match)
2. **OAuth consent screen → Scopes**: this app requests
   `gmail.readonly` and `gmail.send`. Those are "sensitive" scopes — while
   your consent screen is in **Testing**, add every employee's Google account
   under **Test users** or they'll be blocked at the consent screen. Move to
   **In production** (which Google reviews) only once you want this open to
   people you haven't manually added.
3. **Enable the Gmail API** for this project if you haven't (APIs & Services
   → Library → Gmail API → Enable).

## 3. Secrets

`.env` is already filled in for local dev (`npm run dev`) — it's gitignored,
never commit it. None of these need a `VITE_` prefix: they're server-only and
read via `process.env`, never shipped to the browser.

For production, add the same names in Vercel — Project → Settings →
Environment Variables, or from the CLI:

```bash
vercel env add GOOGLE_CLIENT_ID
vercel env add GOOGLE_CLIENT_SECRET
vercel env add GOOGLE_REDIRECT_URI      # your real https://<project>.vercel.app (or custom domain) callback URL
vercel env add SUPABASE_URL
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add SESSION_SECRET            # reuse the one in .env, or generate a new one
vercel env add OWNER_PASSWORD            # change this from the carried-over default
```

Redeploy after adding or changing any of these — existing deployments keep
whatever values they were built with.

## 4. Run it locally

```bash
npm install
npm run dev
```

- `/` — landing page
- `/login` — admin ("Captain") sign-in, password from `OWNER_PASSWORD`
- `/dashboard`, `/mailboxes` — admin views; each connected mailbox has a
  **View inbox** button → `/inbox/$mailboxId` to read threads and reply
- `/j/<code>` — the link you send employees; clicking **Connect my Gmail**
  sends them straight to Google (sign-in and the Gmail grant happen in one
  consent screen — there's no separate account to create)

## 5. Deploy

```bash
vercel          # preview deployment
vercel --prod   # production
```

Or push to Git and import the repo at vercel.com/new — `vercel.json` pins the
framework preset to TanStack Start so detection doesn't depend on guesswork.

Once you have a real deployment URL, go back and update `GOOGLE_REDIRECT_URI`
(both in Vercel's env vars and as an Authorized redirect URI on the Google
OAuth client) to match it exactly, then redeploy.

## Notes / things worth knowing

- **The exported zip had several files missing already**, unrelated to
  Base44 (`StatTiles`, `ConnectionLog`, `AppLayout`, `OwnerLoginPage`, the
  landing-page components, `components/ui/input.jsx`). I rebuilt minimal
  versions in the existing visual style so the app actually builds — these
  are the ones most worth a restyle pass if you want this to look more
  finished.
- The owner password was previously hardcoded in source as `Captain@6334`.
  It's carried into `.dev.vars` so nothing breaks today, but change it now
  that it's a secret instead of code anyone with the zip could read.
- Admin replies are sent **as the connected employee's Gmail address** (that's
  what "respond to emails" requires) — the employee will see sent mail in
  their own Sent folder.
- Refresh tokens are stored in plain text in the `workers` table right now.
  Fine to ship with, but if you want to harden it later, encrypt
  `refresh_token`/`access_token` at rest (e.g. with a Supabase Vault or an
  app-level encryption key) before this holds real employee data at scale.
