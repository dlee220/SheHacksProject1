# Optaway (prototype)

> The product name lives in one place in code: `APP_NAME` in `lib/config.ts`.

> **Where is my information stored online, and how do I delete it?**

Built with Claude Code on the web and tested on Vercel (no localhost). Start with
`CLAUDE.md` and `docs/PROMPTS.md`.

Find the accounts that hold your personal info, see how risky each one is, and get out.

This is the **backend engine**: magic-link sign-in, multiple mailboxes, Gmail scan,
account detection, personal-info detection, breach monitoring and risk scoring, plus a
temporary `/dashboard` smoke-test page. The UI, policy analysis and deletion requests come next.

## How a user's addresses work

| Address type | How it's verified | Scanned? | Breach-monitored? |
|---|---|---|---|
| Sign-in email | Magic link (Supabase Auth) | Only if also connected via Google | Yes |
| Any Gmail account | Signing in to Google proves ownership | Once per "Connect Gmail" | Yes |
| Any other address | 6-digit code emailed to it | No | Yes |

A user can link as many addresses as they like. Breach lookups only ever run on
addresses the user has verified.

### One-time Gmail access
We read a Gmail inbox once, then let go:
1. "Connect Gmail" asks Google for **online** access only: a token that lasts about an
   hour, and no refresh token, so we can't come back later.
2. The token is never written to the database. It's kept in an encrypted, httpOnly
   cookie that the browser sends only to `/api/scan` (`lib/gmail-access.ts`).
3. The scan uses it, then **revokes it with Google** and clears the cookie, whether the
   scan succeeded or not.
4. To scan again, connect again. (Google ends Testing-mode refresh tokens after 7 days
   anyway, so ongoing access wasn't buying much.)

## How we work: Claude Code on the web + Vercel

There is no local machine in the loop:

1. Claude Code (claude.ai/code) edits the repo in a cloud session, runs
   `npm run typecheck`, `npm run test:detect` and `npm run build`, and pushes a branch.
2. Vercel builds every push. Pushes to `main` go to production
   (`https://<your-app>.vercel.app`); other branches get preview URLs.
3. You test in a browser (desktop or phone) against the **production URL**, because
   that's the URL registered with Supabase and Google. Check failures in
   Vercel → your project → Logs.

Claude Code's cloud session can't reach your Supabase or Vercel dashboards and has no
secrets, so real sign-in, Gmail and scan testing happen on Vercel.

### Why one URL matters
`NEXT_PUBLIC_APP_URL` (e.g. `https://your-app.vercel.app`) is used for **every**
redirect: the magic-link return (`/auth/callback`), the Google OAuth redirect URI
(`/api/mailboxes/google/callback`) and post-sign-in redirects. It must exactly match what
you register in Supabase and Google Cloud. `NEXT_PUBLIC_*` values are baked in at build
time, so **redeploy after changing it**.

Preview deployments (branch URLs) can load pages, but sign-in and Gmail redirect to the
production URL. Test auth flows on production after merging.

## Setup (about 45 minutes)

Step-by-step, in this order (each step needs a value from the one before):

### 1. Vercel: get your URL
1. vercel.com → Add New → Project → import this GitHub repo. Framework: Next.js (auto).
2. Deploy once (it will build; pages will error until env vars are set).
3. Note the production domain, e.g. `https://your-app.vercel.app`.
   This is your **APP URL** below. No trailing slash.

### 2. Supabase
1. supabase.com → New project:
   - Database password: "Generate a password" and save it in a password manager
     (the app doesn't use it).
   - Region: "Need a specific region?" → Sydney (closest to Australian users).
   - Data access: keep **Enable Data API** on (the app needs it); untick **Grant API access
     to new tables automatically** (the schema grants exactly what's needed); tick
     **Enable RLS on new tables automatically**.
2. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. Authentication → Sign In / Providers → Email: enabled (magic links are on by default).
4. Authentication → URL Configuration:
   - Site URL: `APP URL`
   - Redirect URLs: add `APP URL/**`
5. Project Settings → API (or API Keys): copy the Project URL, the `anon` public key and
   the `service_role` secret key.
6. Note: Supabase's built-in email sender allows only a few emails an hour. Enough for
   testing; for the demo, add custom SMTP (Authentication → Emails → SMTP, e.g. Resend).

### 3. Google Cloud (the fiddliest step)
1. console.cloud.google.com → new project.
2. APIs & Services → Library → **Gmail API** → Enable.
3. Google Auth Platform (OAuth consent screen) → Get started → External.
   App name: Optaway; support email: yours.
4. Data Access → Add scope `https://www.googleapis.com/auth/gmail.readonly`.
5. Audience → leave **Testing**, add the demo Gmail address under **Test users**.
   Only test users can connect; that's fine for the prototype.
6. Clients → Create client → Web application.
   - Authorised JavaScript origins: `APP URL`
   - Authorised redirect URIs: `APP URL/api/mailboxes/google/callback`
7. Copy the client ID and secret.

### 4. Other keys
- `TOKEN_ENCRYPTION_KEY`: 32 random bytes, base64. Generate with `openssl rand -base64 32`
  (or ask Claude Code to generate one in its session and paste it straight into Vercel;
  don't commit it).
- `RESEND_API_KEY`: free account at resend.com (for codes to non-Gmail addresses).
  Without a verified domain, Resend only sends from `onboarding@resend.dev` to your own
  address, which is fine for a demo.
- `HIBP_API_KEY`: optional, from haveibeenpwned.com/API/Key (paid).
  - Without it, **company breaches** still work (free public breach list).
  - For a demo without a paid key, HIBP accepts the test key `00000000000000000000000000000000`
    only for its test addresses. Set `HIBP_DEMO_MODE=true` to look up
    `account-exists@hibp-integration-tests.com` instead of the real address.
    Label this clearly as demo data on screen.

### 5. Vercel environment variables
Vercel → project → Settings → Environment Variables. Add each name from `.env.example`
for **Production** (and Preview if you want). Then Deployments → latest → Redeploy.

### 6. Smoke test (on the production URL)
1. Open `APP URL` → you land on `/login` → enter your email → open the link **in the same
   browser** → you land on `/dashboard`.
2. "Connect a Gmail account" → sign in as the demo test user → back on `/dashboard`
   with "Connected …".
3. "Scan this inbox" (within the hour) → JSON with `messagesScanned`, `confirmed`,
   `potential` and `accessRevoked: true`. A second scan asks you to connect again.
4. "Show dashboard data" → accounts with risk scores and evidence labels.
5. Supabase → Table Editor → `accounts` has rows. Done.

### Local development (optional)
If someone does run it locally: `npm install`, `cp .env.example .env.local`, set
`NEXT_PUBLIC_APP_URL=http://localhost:3000`, add `http://localhost:3000/**` to Supabase
Redirect URLs and `http://localhost:3000/api/mailboxes/google/callback` to the Google
client, then `npm run dev`.

## API

| Route | What it does |
|---|---|
| `/welcome`, `/login`, `/connect`, `/scan` | Onboarding: sign in, connect Gmail (or verify other addresses), one-time scan |
| `/footprint`, `/accounts`, `/accounts/:id` (+ `/policy`, `/data`, `/guidance`, `/updates`) | Your companies, what they hold, policy summary with quotes, advice and how to delete |
| `/radar`, `/radar/:key`, `/learn` | Breaches, policy changes and reviews; privacy basics |
| `GET /auth/callback` | Magic-link return; creates the session |
| `POST /auth/sign-out` | Sign out |
| `GET /smoke` | Backend smoke-test page (raw JSON); `/dashboard` redirects to `/footprint` |
| `POST /api/alerts/review` `{ key, reviewed }` | Mark a Radar alert reviewed |
| `POST /api/deletion` `{ accountId, action }` | Track a deletion the user does themselves: sent / deleted / no_response / reset |
| `GET /api/mailboxes/google/start` | Connect a Gmail account (repeat to add more) |
| `GET /api/mailboxes/google/callback` | OAuth return; puts the one-time access token in an encrypted cookie |
| `POST /api/mailboxes/email` `{ email }` | Add another address and email it a code |
| `POST /api/mailboxes/email/confirm` `{ mailboxId, code }` | Verify that address |
| `POST /api/scan` `{ mailboxId }` | Scan a just-connected Gmail inbox once, then revoke access (409 + `reconnect: true` if access is missing or expired) |
| `POST /api/breaches` | Check all verified addresses + breached companies |
| `PATCH /api/accounts/:id` `{ answer?, decision?, monitored? }` | Mine / not mine, keep/later/delete plan, watch on Radar |
| `POST /api/policies/analyse` `{ domain?, force? }` | Analyse privacy policies of the user's own companies (needs `ANTHROPIC_*`) |
| `GET /api/dashboard` | Everything the dashboard needs, incl. `policies` |

## Detection rules (lib/detect.ts)

- **Confirmed account**: welcome, verification (including "123456 is your … code" and
  sign-in links), password, security alert, receipt/bill/statement/booking, shipping,
  terms/privacy update, or birthday emails.
- **Potential account**: only marketing or one-off emails. Newsletter welcomes and
  abandoned-cart emails count as marketing.
- **Personal info** (from email evidence):
  - Address: shipping notices, or explicit "delivery/billing address" text.
    A raw street-address regex is deliberately NOT used: it would match every
    company's own postal address in email footers.
  - DOB: birthday emails, age-verification mentions.
  - Phone: phone-verification or "ending in 42" phone mentions.
  - Payment: "Visa ending in 4242" style text.
  - Name: greetings using the user's first name.
- Mailing services (SendGrid, Mailchimp, Shopify, etc.) are attributed to the real company via Reply-To.
- Ignored: people (gmail.com, outlook.com, etc.), the user's own domains, sign-in relays
  that send for other apps (Supabase, Auth0, Firebase), and the mailbox provider itself
  (Google, for a Gmail inbox).
- A re-scan removes rows that the current rules no longer count as companies, but never
  rows the user confirmed or that have a deletion request.
- `scripts/fixtures/emails.ts` holds ~50 invented sample emails with expected results.
  When a real scan gets something wrong, add a case there (describe it; don't paste real email).

## Privacy rules built in
- Email bodies are fetched only for likely receipt/shipping/birthday/security emails,
  used in memory, and never stored. Only labels like "Shipping notice, 8 Mar 2025" are saved.
- No Gmail tokens are stored. One-time access tokens live only in an AES-256-GCM
  encrypted cookie for up to an hour and are revoked right after the scan.
- Breach lookups only run on verified addresses.

## Where it runs
Server code (scans, policy analysis, page data) runs in Vercel's **Sydney region** (`syd1`,
set in `vercel.json`), next to the Supabase project (create it in Sydney too). Emails are
processed there in memory and never stored. The tiny session-refresh middleware runs on
Vercel's edge network near each visitor; it handles only the sign-in cookie, never email.

## Scan limits
Defaults: last 36 months, up to 1,500 messages (`SCAN_MONTHS`, `SCAN_MAX_MESSAGES`).
The scan route asks for up to 300 seconds; check your Vercel plan's function limit
and lower `SCAN_MAX_MESSAGES` if it times out.

## Privacy-policy analysis
For each company, finds its privacy policy, has Claude extract facts (what they
collect, selling, ads sharing, overseas storage, retention, how to delete, settings
you can turn off), and **keeps an answer only if its exact quote is found in the
policy**. Results are shared across users in `policies`, re-checked after 30 days, and
re-analysed only when the policy text changes. Only public policy text goes to Claude.
To test: set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` in Vercel, redeploy, then click
**Analyse privacy policies** on `/dashboard` and **Show dashboard data**.
Roughly US$0.07–0.30 per policy; set a spend limit in the Anthropic Console.

### Demo: pre-computed policies (no API cost)
`supabase/seed/policies.sql` holds analyses for the demo companies, made in a Claude
Code session from each company's live policy, with every quote verified by the app's
own validator. Load it once: Supabase → SQL Editor → New query → paste the file → Run.
Then re-scan the demo inbox; risk scores pick the policies up automatically.
Source analyses are in `supabase/seed/analyses/` (rebuild the SQL with
`scripts/build-policy-seed.ts`). Included now: eBay, Instagram, Kmart, Pinterest, Sephora.
Ready for later: Canva, Uber, Spotify, MECCA. Sephora blocks automated access and
Instagram's reachable page is a summary, so their text was pasted from a browser
(relevant sections kept verbatim for quote checking).

## The Optaway UI
Ported from the designer's prototype (`docs/design/prototype/`) to Next.js, keeping its
design and journey, with simulated parts replaced by real data:
Gmail connection and one-time scan, real accounts (confirmed / not sure), policy summaries
with exact quotes, keep/delete advice (`lib/advice.ts`), Radar alerts from real breaches and
policies (`lib/alerts.ts`), saved monitoring and decisions. Requires
`supabase/migrations/003_account_preferences.sql`.
Footprint answers "where is my information" first (proven by emails vs. "may collect"),
shows every company as a dot on the radar (closer = act sooner) and groups the list by
advice. Deletions are tracked: planned → request sent (from the user's own mail app) →
waiting (follow-up after 30 days) → confirmed, with progress on Footprint and Accounts.
The bell counts only breaches and policy changes; reviews wait on the Radar.
Not built yet: push/email notifications, Terms of service summaries, Outlook.

## Next steps
1. UI polish from real use; PWA manifest and icons.
2. Policy analysis: review real results, tune, keep/delete advice (see BUILD_PLAN Phase 2).
3. Deletion requests: self-serve links + generated request emails + status tracking.
