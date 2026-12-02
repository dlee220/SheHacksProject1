# Optaway

The product is called **Optaway**. Never hard-code the name in code: import `APP_NAME`
from `lib/config.ts`.

## The problem we're solving
**"Where is my information stored online, and how do I delete it?"**

Every feature should help a user answer one of those two questions:
1. **Where:** which companies have an account with me, and what personal info
   (address, date of birth, phone, payment, name) each one holds.
2. **How to delete:** the fastest real route out of each account, and tracking
   until it's done.

If a feature doesn't serve one of those, it waits.

## Status
- Prototype for a presentation. Web app first, styled as a mobile app (PWA).
  A React Native (Expo) app comes later, so keep business logic in `lib/`, not in components.
- **Backend engine is written but has never been run against real services.**
  `npm run test:detect`, `npm run typecheck` and `npm run build` pass offline.
  Real scans, policy analyses (pre-computed demo seed) and breach checks work on Vercel.
  The Optaway UI (from the designer's prototype in `docs/design/prototype/`) is ported to
  Next.js and wired to the real backend.
- **Workflow: Claude Code on the web + Vercel. No localhost.** The cloud session has no
  secrets and can't reach Supabase, Google or the deployed app. Verify with typecheck,
  tests and `npm run build`; for UI, use Playwright screenshots with mocked data. The
  user tests real flows on the Vercel production URL and pastes back results.
- Build history: `docs/archive/BUILD_PLAN.md` (task order) and `docs/archive/PROMPTS.md` (phases).

## Stack
- Next.js 15 (App Router) + TypeScript + plain CSS (`app/globals.css`, the designer's system; no Tailwind)
- Supabase: Auth (magic link) + Postgres with RLS. Schema in `supabase/schema.sql`
- Gmail API (`gmail.readonly`, OAuth app in Testing mode with test users)
- Have I Been Pwned API v3
- Resend for verification codes
- Claude API for privacy-policy analysis and deletion letters
- Deploy: Vercel, functions pinned to Sydney (`vercel.json` → `syd1`)

## Commands
- `npm run typecheck`: must pass before finishing any task
- `npm run test:detect`: offline detection tests; must pass before finishing any task
- `npm run test:policy`: offline policy-pipeline tests; must pass before finishing any task
- `npm run test:app`: offline tests for advice, alerts, policy wording; must pass before finishing any task
- Screenshots with sample data: `OPTAWAY_PREVIEW=1 npm run dev` (works only under `next dev`; never in production)
- `npm run build`: what Vercel runs; must pass before pushing (dummy `NEXT_PUBLIC_*` env is fine)
- `npm run dev`: only if someone runs locally (we normally don't)

## Layout
- `lib/config.ts`: `APP_NAME`, `appUrl()` (all redirects come from `NEXT_PUBLIC_APP_URL`), `safeNextPath()`
- `lib/auth.ts`: send magic link; `app/login`, `app/auth/callback`, `app/auth/sign-out`
- `middleware.ts` + `lib/supabase/middleware.ts`: session refresh, protects `/dashboard`
- `lib/detect.ts`: classifies emails, decides confirmed vs potential, finds PII evidence
- `lib/domains.ts`: sender → company (handles mailing services, personal senders, aliases)
- `lib/risk.ts`: risk score (PII + policy + breaches)
- `lib/hibp.ts`: breach catalogue (free) and per-address lookups (paid key)
- `lib/google.ts`: OAuth (one-time, online access), revoke, message fetching
- `lib/gmail-access.ts`: seals/opens the one-time access token cookie
- `lib/scan.ts`: orchestrates a scan and writes results
- `lib/verify-email.ts`: 6-digit code verification for non-Gmail addresses
- `lib/crypto.ts`: AES-256-GCM token encryption, code hashing
- `lib/policy/*`: privacy-policy pipeline (find → fetch → extract → chunk → Claude →
  validate quotes → merge → store). See the `policy-analysis` skill.
- `lib/app-data.ts`: loads one user's accounts, policies, breaches, alerts for the screens (RLS client)
- `lib/advice.ts`: keep/delete verdict, reasons with evidence, steps, deletion route (rules, not AI)
- `lib/alerts.ts`: Radar alerts from breaches, policy changes and policy reviews
- `lib/policy-view.ts`: policy analysis → plain-language points with quotes
- `lib/categories.ts`: company categories and placeholder logo tiles
- `lib/deletion.ts`: deletion tracking stages, progress, request/follow-up emails (mailto)
- `lib/footprint.ts`: "where your information is" summary, advice groups, radar placement
- `app/(onboarding)/*`: welcome, login, connect, scan · `app/(main)/*`: footprint, accounts, radar, learn
- `components/*`: UI ported from the prototype
- `app/api/*`: route handlers (see the API table in `docs/SETUP.md`)
- `lib/demo.ts` + `app/demo`: public demo (`/demo`) with the invented sample data in
  `lib/preview-data.ts`; no database, nothing saved, APIs still require sign-in.
  `OPTAWAY_PUBLIC_DEMO=0` turns it off. Never let demo mode read real rows.
- `README.md` is the portfolio overview; setup and technical notes are in `docs/SETUP.md`

## Hard rules (privacy product: these are non-negotiable)
1. **Never store email bodies, snippets or subjects.** Only store derived labels like
   "Shipping notice, 8 Mar 2025". Bodies are used in memory during a scan, then dropped.
2. **Never log email content or tokens**, including in `console.log` while debugging.
3. **Gmail access is one-time.** Request `access_type: "online"` only (never offline or
   refresh tokens). The access token lives only in the encrypted httpOnly cookie from
   `lib/gmail-access.ts` (path `/api/scan`), is never written to the database or returned
   from an API, and is revoked with Google after every scan. `mailbox_secrets` (RLS on,
   no policies) holds only verification codes; never add a policy that exposes it.
4. **Breach lookups only run on addresses with `verified_at` set.** Never let a user look up
   an address they haven't verified; that would make this a stalking tool.
5. **No account enumeration.** Never probe third-party sign-up or password-reset forms to
   check whether an address has an account.
6. Service-role client (`adminClient`) bypasses RLS: **every query through it must filter by
   `user_id`** of the signed-in user.
7. Deletion requests are sent **from the user's own mail client** (`mailto:` for the prototype).
   We never send email to companies on a user's behalf.
8. Policy analysis must store an **exact quote** as evidence for every answer, and use
   `"not_stated"` rather than guessing.

## Conventions
- TypeScript strict. No `any` in new code unless wrapping an untyped library.
- Server work in route handlers or `lib/`; components stay thin.
- Australian English and dates (en-AU) in the UI. Australia first for legal wording
  (Privacy Act / APPs), with GDPR/CCPA variants.
- Config via env vars (see `.env.example`); never hard-code keys or model names.
- Build every redirect and callback URL with `appUrl()`, never from request headers or
  hard-coded hosts. The Google redirect URI is `appUrl("/api/mailboxes/google/callback")`.
- Never log raw error objects from Google or Supabase clients; they carry auth headers.
  Log status and message only.
- Keep the Claude model name in an env var (`ANTHROPIC_MODEL`); check Anthropic's docs for
  current model names rather than assuming.

## UI and copy
- **Design source of truth: the designer's prototype** in `docs/design/prototype/`
  (blue-green frosted panels, Inter/system type, radar motif, light mode only by design).
  Keep its look, layouts, navigation and journey; `app/globals.css` is its stylesheet with
  marked additions. Don't redesign; extend with its existing classes.
- Mobile-first, 520px max width. Bottom nav: Footprint, Accounts, Radar, Learn.
- Plain words from the user's side: "Companies that have your address", not "PII findings".
  Buttons say exactly what happens.
- Every claim on screen shows its evidence: the email label, the exact policy quote, or the
  breach source. Never present "not stated" as "no".
- Potential accounts say plainly: "We're not sure you have an account here" with
  "I have an account" / "Not mine".
- The one bold element is the risk/advice view on the account page.
- Logos are generic letter tiles, never brand artwork.
- Respect reduced motion, visible keyboard focus and AA contrast.

## Demo constraints
- Demo uses a dedicated demo Gmail account, never a team member's real inbox.
- `HIBP_DEMO_MODE=true` uses HIBP's test address; the UI must label that data as demo.
- Policy analyses for the demo inbox's companies can be pre-computed into `policies`.
