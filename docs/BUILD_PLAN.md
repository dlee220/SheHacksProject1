# Build plan

Work through phases in order. Each phase ends with `npm run typecheck`,
`npm run test:detect` and `npm run build` passing, and a short note of what to test by
hand on the Vercel production URL (we use Claude Code on the web; there is no localhost).

## Phase 0 – Get the backend running
- [x] `npm install`, `npm run test:detect`, `npm run typecheck`, `npm run build`.
- [x] Restore folder layout after the flat upload; upgrade Next.js to a patched 15.5.x
  (15.1.6 has a middleware auth bypass and the RSC RCE; Vercel blocks it).
- [x] `APP_NAME` placeholder in `lib/config.ts`; `appUrl()` builds every redirect from
  `NEXT_PUBLIC_APP_URL`; Google redirect URI derived from it.
- [x] `app/layout.tsx`, `app/page.tsx`, magic-link `/login` (server action →
  `lib/auth.ts`), `/auth/callback` (`exchangeCodeForSession`, or `verifyOtp` for
  `token_hash` links), `POST /auth/sign-out`.
- [x] `middleware.ts` for Supabase session refresh (per @supabase/ssr docs); redirects
  signed-out users away from `/dashboard`.
- [x] Temporary `/dashboard` smoke-test page: connect Gmail, scan, check breaches, view JSON.
- [x] One-time Gmail access: online token in an encrypted cookie, revoked after the scan;
  no tokens in the database.
- [ ] User: set up Vercel, Supabase, Google Cloud and env vars (README §1–5).
- [ ] Smoke test on the production URL (README §6). Fix anything that breaks.

**Done when:** a real scan of the demo inbox produces accounts in Supabase.

## Phase 1 – UI ("Where is my information?")
Screens (mobile, PWA manifest, bottom tabs):
1. **Welcome / sign in:** the problem in one line, magic-link sign-in,
   "We never store your emails".
2. **Add your addresses:** list of verified addresses; "Connect Gmail" (repeatable);
   "Add another address" → code entry. Explain: Gmail = scanned + monitored,
   others = monitored for breaches.
3. **Scanning:** starts automatically right after "Connect Gmail" (access is one-time),
   progress with a live count, then "Access to your inbox has been cancelled" and the dashboard.
4. **Accounts (dashboard):** headline answers: how many companies have your address,
   your date of birth, your phone, your card. Tabs: Confirmed / Potential.
   Sorted by risk. Filter chips by info type (address, DOB, phone, payment).
5. **Account detail:** what they hold (with evidence), breach history, policy summary
   (Phase 2), "Request deletion" (Phase 3).
6. **Breaches:** your addresses' breaches + breached companies you use,
   with what was exposed.
7. **Requests:** placeholder until Phase 3.

## Phase 2 – Policy analysis
Design and rules: `.claude/skills/policy-analysis/`. Code: `lib/policy/`.
- [x] `find.ts`: common paths (`/privacy`, `/privacy-policy`, `/legal/privacy`,
  `/privacy-notice`, `/legal/privacy-policy`), then the homepage "privacy" link.
- [x] `fetch.ts`: https + public hosts only (domains come from forgeable senders),
  robots.txt, 1 request/sec per host, 15 s timeout, 3 MB cap.
- [x] `extract.ts`: `jsdom` + `@mozilla/readability` → clean text with headings;
  under 500 words → `needs_browser`. PDFs → `needs_browser` for now.
- [x] `text.ts`: content hash (skip unchanged policies), chunking (~3,500 words),
  quote matching, robots.txt rules.
- [x] `analyse.ts` + `prompt.ts`: Claude via structured outputs (`ChunkAnalysisSchema`),
  model from `ANTHROPIC_MODEL`, effort `medium`, `fallbacks: "default"`.
  Additions agreed: `policy_last_updated`, `user_controls` ("what you can turn off").
- [x] `merge.ts`: validate every quote per chunk (bad quote → `not_stated`), then merge
  (yes > no > not_stated; most specific text wins).
- [x] `index.ts`: orchestrates, stores in `policies`, re-scores the user's own accounts,
  flags `policy_changed_at`. Re-check after 30 days (ok) / 7 days (not found, failed).
- [x] `POST /api/policies/analyse` (user's own domains only) + "Analyse privacy policies"
  button on `/dashboard`; analyses appear under `policies` in `GET /api/dashboard`.
- [x] `npm run test:policy`: offline tests with invented policy text.
- [ ] User: add `ANTHROPIC_API_KEY` + `ANTHROPIC_MODEL` in Vercel; run on 3 real
  policies (Instagram, Pinterest + 1) and review the results before UI wiring.
- [x] Demo pre-compute without API cost: policies fetched with the pipeline in a Claude
  Code session, analysed by Claude there, verified with the app's validator, and
  written to `supabase/seed/policies.sql` (`scripts/build-policy-seed.ts`).
  Focus companies done: eBay, Instagram, Kmart, Pinterest, Sephora (Instagram and
  Sephora from browser-pasted text: Sephora blocks automated access; Instagram's
  reachable page is a summary).
- [ ] Later: add Canva, Uber, Spotify, MECCA to the seed (analyses already in
  `supabase/seed/analyses/`).
- [ ] Keep / delete advice: fixed rules in `lib/advice.ts` with tests (Claude extracts
  facts, rules decide), every reason linked to its evidence.
- [ ] Later: headless browser for JS-only policies; PDF policies.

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
- Custom SMTP for Supabase auth emails (built-in sender is rate-limited).
- Full dry run of the demo story (see README).

## Later (not for the prototype)
Outlook/IMAP, .mbox upload, native app (Expo), app-store and SMS imports,
Google restricted-scope verification + security assessment, data broker removal.
