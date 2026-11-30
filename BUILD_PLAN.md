# Build plan

Work through phases in order. Each phase ends with `npm run typecheck` and
`npm run test:detect` passing, and a short note of what to test by hand.

## Phase 0 – Get the backend running (have not been run yet)
- `npm install`, `npm run test:detect`, `npm run typecheck`.
- Walk the user through Supabase setup (README §2) and Google Cloud setup (README §3)
  one step at a time, waiting for confirmation at each step. Create `.env.local`.
- Add a minimal `app/layout.tsx`, `app/page.tsx` and a magic-link `/login` page plus
  `/auth/callback` route (Supabase `exchangeCodeForSession`) so sign-in works.
- Add `middleware.ts` for Supabase session refresh (per @supabase/ssr docs).
- Smoke test: sign in → connect demo Gmail → `POST /api/scan` → `GET /api/dashboard`
  returns accounts. Fix anything that breaks.

**Done when:** a real scan of the demo inbox produces accounts in Supabase.

## Phase 1 – UI ("Where is my information?")
Screens (mobile, PWA manifest, bottom tabs):
1. **Welcome / sign in:** the problem in one line, magic-link sign-in,
   "We never store your emails".
2. **Add your addresses:** list of verified addresses; "Connect Gmail" (repeatable);
   "Add another address" → code entry. Explain: Gmail = scanned + monitored,
   others = monitored for breaches.
3. **Scanning:** progress with a live count; then lands on the dashboard.
4. **Accounts (dashboard):** headline answers: how many companies have your address,
   your date of birth, your phone, your card. Tabs: Confirmed / Potential.
   Sorted by risk. Filter chips by info type (address, DOB, phone, payment).
5. **Account detail:** what they hold (with evidence), breach history, policy summary
   (Phase 2), "Request deletion" (Phase 3).
6. **Breaches:** your addresses' breaches + breached companies you use,
   with what was exposed.
7. **Requests:** placeholder until Phase 3.

## Phase 2 – Policy analysis
- `lib/policy/find.ts`: find policy URL (try `/privacy`, `/privacy-policy`, `/legal/privacy`,
  `/privacy-notice`, then the homepage footer link containing "privacy").
- `lib/policy/extract.ts`: fetch + `@mozilla/readability` + `jsdom` → clean text.
  Respect robots.txt, 1 request/sec per domain, cache by content hash.
- `lib/policy/analyse.ts`: Claude API with a strict JSON schema:
  `data_collected[]`, `sells_data`, `shares_for_ads`, `retention_after_deletion`,
  `deletion_method` (self_serve | email | form | not_stated), `deletion_url`,
  `privacy_contact_email`, `data_stored_overseas`, `governing_law`,
  plus `evidence` = exact quote per field. Values `"not_stated"` when absent.
  Chunk long policies, extract per chunk, merge.
  Validate output (zod); reject answers whose quote isn't found in the source text.
- `scripts/analyse-policies.ts`: pre-compute for a list of domains (for the demo).
- Re-score risk after analysis. Show "Policy last checked" and "Policy changed since" flags.

## Phase 3 – Deletion ("How do I delete it?")
- Deletion route per account, best first:
  1. `deletion_url` from the policy analysis
  2. JustDeleteMe dataset (GitHub; check its licence before bundling)
  3. Privacy contact email → generated request
- `lib/deletion/letter.ts`: Claude drafts a short request citing the Australian Privacy
  Principles (and GDPR / CCPA when the company operates there): delete my account and
  personal info, confirm in writing, stop sharing with third parties. Include the
  account email only, never DOB or address.
- Flow: preview letter → "Open in my email app" (`mailto:`) → mark Requested →
  follow-up date +30 days → Confirmed deleted / No response.
- Requests tab lists everything with status. Dashboard shows progress
  ("4 of 12 high-risk accounts removed").

## Phase 4 – Demo polish
- Seed script for the demo user (pre-computed policies, one breach in demo mode).
- "Coming in the app" screens: App Store/Play history import, SMS-verified accounts.
- PWA icons, splash, Add to Home Screen.
- Deploy to Vercel; add the Vercel callback URL in Google Cloud and Supabase.
- Full dry run of the demo story (see README).

## Later (not for the prototype)
Outlook/IMAP, .mbox upload, native app (Expo), app-store and SMS imports,
Google restricted-scope verification + security assessment, data broker removal.
