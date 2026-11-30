# Privacy Project (working name)

The product has no final name. Never hard-code it: import `APP_NAME` from `lib/config.ts`.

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
  Phase 0 code (sign-in, callback, middleware, smoke-test page) is in; next step is
  the user's smoke test on Vercel.
- **Workflow: Claude Code on the web + Vercel. No localhost.** The cloud session has no
  secrets and can't reach Supabase, Google or the deployed app. Verify with typecheck,
  tests and `npm run build`; for UI, use Playwright screenshots with mocked data. The
  user tests real flows on the Vercel production URL and pastes back results.
- See `docs/BUILD_PLAN.md` for the task order and `docs/PROMPTS.md` for the phases.

## Stack
- Next.js 15 (App Router) + TypeScript + Tailwind (to be added with the UI)
- Supabase: Auth (magic link) + Postgres with RLS. Schema in `supabase/schema.sql`
- Gmail API (`gmail.readonly`, OAuth app in Testing mode with test users)
- Have I Been Pwned API v3
- Resend for verification codes
- Claude API for privacy-policy analysis and deletion letters
- Deploy: Vercel

## Commands
- `npm run typecheck`: must pass before finishing any task
- `npm run test:detect`: offline detection tests; must pass before finishing any task
- `npm run test:policy`: offline policy-pipeline tests; must pass before finishing any task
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
- `app/api/*`: route handlers (see README table)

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
- Mobile-first at ~390px wide. Bottom tab bar: Accounts, Breaches, Requests, Settings.
- Plain words from the user's side: "Companies that have your address", not "PII findings".
  Buttons say exactly what happens ("Request deletion", then the toast says "Deletion requested").
- Every claim on screen shows its evidence ("Why we think this": the email label or the policy quote).
- Potential accounts say plainly: "We're not sure you have an account here" with
  "I have an account" / "Not mine".
- Avoid a generic template look (identical rounded cards with soft grey shadows everywhere,
  gradient washes, all-caps labels). Pick a deliberate palette and type pairing that fits
  a calm, trustworthy privacy tool, and put the boldness in one place: the risk view.
- Respect reduced motion, visible keyboard focus, AA contrast, light and dark mode.

## Demo constraints
- Demo uses a dedicated demo Gmail account, never a team member's real inbox.
- `HIBP_DEMO_MODE=true` uses HIBP's test address; the UI must label that data as demo.
- Policy analyses for the demo inbox's companies can be pre-computed into `policies`.
