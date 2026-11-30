# Footprint (prototype)

> **Where is my information stored online, and how do I delete it?**

Using Claude Code? Start with `CLAUDE.md` and `docs/PROMPTS.md`.

Find the accounts that hold your personal info, see how risky each one is, and get out.

This is the **backend engine**: sign-in data model, multiple mailboxes, Gmail scan,
account detection, personal-info detection, breach monitoring and risk scoring.
The UI, policy analysis and deletion requests come next.

## How a user's addresses work

| Address type | How it's verified | Scanned? | Breach-monitored? |
|---|---|---|---|
| Sign-in email | Magic link (Supabase Auth) | Only if also connected via Google | Yes |
| Any Gmail account | Signing in to Google proves ownership | Yes | Yes |
| Any other address | 6-digit code emailed to it | No | Yes |

A user can link as many addresses as they like. Breach lookups only ever run on
addresses the user has verified.

## Setup (about 45 minutes)

### 1. Install
```bash
npm install
cp .env.example .env.local
npm run test:detect        # offline test of the detection engine
```

### 2. Supabase
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Authentication → Providers → Email: enable magic links.
4. Authentication → URL Configuration: set Site URL to `http://localhost:3000`.
5. Project Settings → API: copy the URL, anon key and service role key into `.env.local`.

### 3. Google Cloud (do this early; it's the fiddliest step)
1. Create a project at console.cloud.google.com.
2. APIs & Services → Library → enable **Gmail API**.
3. OAuth consent screen → External → add the scope `.../auth/gmail.readonly`.
4. Leave the app in **Testing** and add your demo Gmail address(es) under **Test users**.
   Only test users can connect; that's fine for the prototype.
5. Credentials → Create OAuth client ID → Web application.
   Authorised redirect URI: `http://localhost:3000/api/mailboxes/google/callback`
   (add your Vercel URL version too when you deploy).
6. Copy the client ID and secret into `.env.local`.

### 4. Other keys
- `TOKEN_ENCRYPTION_KEY`: `openssl rand -base64 32`
- `RESEND_API_KEY`: free account at resend.com (for codes to non-Gmail addresses).
  Without a verified domain, Resend only sends to your own address, which is fine for a demo.
- `HIBP_API_KEY`: optional, from haveibeenpwned.com/API/Key (paid).
  - Without it, **company breaches** still work (free public breach list).
  - For a demo without a paid key, HIBP accepts the test key `00000000000000000000000000000000`
    only for its test addresses. Set `HIBP_DEMO_MODE=true` to look up
    `account-exists@hibp-integration-tests.com` instead of the real address.
    Label this clearly as demo data on screen.

## API

| Route | What it does |
|---|---|
| `GET /api/mailboxes/google/start` | Connect a Gmail account (repeat to add more) |
| `GET /api/mailboxes/google/callback` | OAuth return; stores encrypted refresh token |
| `POST /api/mailboxes/email` `{ email }` | Add another address and email it a code |
| `POST /api/mailboxes/email/confirm` `{ mailboxId, code }` | Verify that address |
| `POST /api/scan` `{ mailboxId }` | Scan a connected Gmail inbox |
| `POST /api/breaches` | Check all verified addresses + breached companies |
| `PATCH /api/accounts/:id` `{ answer: "mine" \| "not_mine" }` | User feedback on potential accounts |
| `GET /api/dashboard` | Everything the dashboard needs |

## Detection rules (lib/detect.ts)

- **Confirmed account**: welcome, verification, password, security alert, receipt,
  shipping, terms/privacy update, or birthday emails.
- **Potential account**: only marketing or one-off emails.
- **Personal info** (from email evidence):
  - Address: shipping notices, or explicit "delivery/billing address" text.
    A raw street-address regex is deliberately NOT used: it would match every
    company's own postal address in email footers.
  - DOB: birthday emails, age-verification mentions.
  - Phone: phone-verification or "ending in 42" phone mentions.
  - Payment: "Visa ending in 4242" style text.
  - Name: greetings using the user's first name.
- Mailing services (SendGrid, Mailchimp, etc.) are attributed to the real company via Reply-To.
- People (gmail.com, outlook.com, etc.) and the user's own domains are ignored.

## Privacy rules built in
- Email bodies are fetched only for likely receipt/shipping/birthday/security emails,
  used in memory, and never stored. Only labels like "Shipping notice, 8 Mar 2025" are saved.
- Refresh tokens are AES-256-GCM encrypted in a table no user can read.
- Breach lookups only run on verified addresses.

## Scan limits
Defaults: last 36 months, up to 1,500 messages (`SCAN_MONTHS`, `SCAN_MAX_MESSAGES`).
The scan route asks for up to 300 seconds; check your Vercel plan's function limit
and lower `SCAN_MAX_MESSAGES` if it times out.

## Next steps
1. UI: sign-in, connect mailboxes, scanning screen, dashboard, account detail.
2. Policy analysis: fetch policies, analyse with Claude, store in `policies`.
3. Deletion requests: self-serve links + generated request emails + status tracking.
