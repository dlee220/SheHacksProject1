<p align="center"><img src="public/logo.svg" width="64" alt=""></p>

<h1 align="center">Optaway</h1>

<p align="center"><strong>Where is my information stored online, and how do I delete it?</strong></p>

<p align="center">
  <a href="https://privacy-project-pi.vercel.app/demo"><strong>Try the live demo</strong></a> (sample data, no sign-in)
  ·
  <a href="docs/SETUP.md">Setup and technical notes</a>
</p>

<p align="center">
  <a href="https://github.com/dlee220/SheHacksProject1/actions/workflows/ci.yml"><img src="https://github.com/dlee220/SheHacksProject1/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

Optaway scans your inbox **once**, finds the companies that have an account with you,
shows what personal information each one holds (with proof), and walks you through
deleting the accounts you no longer need. It was built in a few days at **SheHacks 2026**
as a mobile-first web app.

<p align="center">
  <img src="docs/screenshots/2-footprint.png" width="200" alt="Footprint: a radar of your companies and where your information is">
  <img src="docs/screenshots/4-account-advice.png" width="200" alt="Account page: a breach alert and the advice to consider deleting, with evidence">
  <img src="docs/screenshots/5-deletion-tracker.png" width="200" alt="Deletion tracker: planned, request sent, waiting, confirmed">
  <img src="docs/screenshots/6-policy.png" width="200" alt="Privacy policy in plain language, with exact quotes">
</p>

## The problem

Most people have dozens of forgotten accounts: an online shop from 2017, an app tried
once. Each one may still hold your address, date of birth or card details, and any of
them can be breached. Finding them all, and working out how to leave each one, is slow
enough that almost nobody does it.

## What Optaway does

| Question | How Optaway answers it |
|---|---|
| **Which companies have my data?** | A one-time, read-only Gmail scan finds sign-ups, receipts, shipping notices and security emails, and says plainly when it's *not sure* you have an account. |
| **What do they hold?** | Every claim shows its evidence: an email label ("Birthday email, 14 Sep 2024"), an exact quote from the company's privacy policy, or a public breach record. |
| **Should I keep it?** | A rules-based keep/delete suggestion with numbered reasons, combining personal info, policy terms and breach history into a risk score. |
| **How do I leave?** | The fastest real deletion route from the policy. Optaway drafts the request in *your own* email app and tracks it: planned → sent → waiting (30-day follow-up) → confirmed. |
| **What changes later?** | A Radar for breaches and privacy-policy changes at the companies you choose to watch. |

## How it works

```mermaid
flowchart LR
  A[Connect Gmail<br/>one-time, read-only] --> B[Scan in memory<br/>detect accounts and personal info]
  B --> C[(Store labels only<br/>never email content)]
  B --> X[Revoke Google access]
  C --> D[Privacy policy analysis<br/>Claude + exact-quote check]
  C --> E[Breach catalogue<br/>Have I Been Pwned]
  D --> F[Risk score and<br/>keep/delete advice]
  E --> F
  F --> G[Deletion request from<br/>your own mail app + tracking]
```

## Privacy by design

A tool that reads your inbox has to earn trust, so these rules are enforced in the code:

- **One-time Gmail access.** Online-only OAuth: no refresh token. The access token lives
  only in an encrypted (AES-256-GCM), httpOnly cookie scoped to the scan endpoint, is
  never written to the database, and is **revoked with Google after every scan**.
- **No email content stored.** Bodies, subjects and snippets are used in memory during the
  scan, then dropped. Only derived labels like "Shipping notice, 3 Oct 2026" are saved.
- **Evidence or nothing.** Every policy answer must quote the policy word for word (the
  app re-checks each quote against the source text), or say "not stated". It never guesses.
- **Not a stalking tool.** Breach lookups only run on addresses the user has verified, and
  the app never probes other sites' sign-up or reset forms.
- **Row-level security** on every table in Postgres; the few server-side admin queries are
  always filtered by the signed-in user.
- **The user stays in control.** Deletion requests go from the user's own mail client;
  Optaway never emails a company on anyone's behalf.

## Built with

- **Next.js 15** (App Router), React 19, TypeScript (strict), plain CSS from the
  designer's system
- **Supabase**: magic-link auth and Postgres with row-level security
- **Gmail API** (`gmail.readonly`), **Have I Been Pwned** breach catalogue, **Resend**
- **Claude API** for privacy-policy extraction, with schema-validated output and a
  quote checker
- **Vercel**, with functions pinned to Sydney next to the database
- Built with **Claude Code** on the web, AI-assisted end to end, guided by the
  project's own rules in [`CLAUDE.md`](CLAUDE.md) and skills in `.claude/skills/`

## Try it

- **Live demo:** [privacy-project-pi.vercel.app/demo](https://privacy-project-pi.vercel.app/demo).
  This is invented sample data for a fictional user. No sign-in, nothing saved, and it
  never touches real accounts.
- **Your own copy:** see [docs/SETUP.md](docs/SETUP.md) for Supabase, Google Cloud and
  Vercel setup, the API and the detection rules.

```bash
npm install
```

```bash
npm run typecheck && npm run test:detect && npm run test:policy && npm run test:app
```

The tests run offline: 48 invented sample emails for detection, the policy pipeline's
quote validation and merging, and the advice, alerts and deletion logic.

## Project layout

| Path | What's there |
|---|---|
| `lib/` | All business logic, kept out of components for a future React Native app: detection (`detect.ts`, `domains.ts`), scan, risk, advice, alerts, deletion tracking, policy pipeline (`policy/`) |
| `app/` | Screens (onboarding, Footprint, Accounts, Radar, Learn, Settings) and API route handlers |
| `components/` | UI ported from the designer's prototype |
| `supabase/` | Schema with RLS, migrations, and pre-computed policy analyses for the demo companies |
| `scripts/` | Offline test suites and fixtures |
| `docs/` | Setup notes, screenshots, the original design prototype, and the build history (`docs/archive/`) |

## Status

A hackathon prototype, working end to end on a dedicated demo inbox. Google sign-in is in
Testing mode (listed test users only), and policy analyses for the demo companies are
pre-computed to keep it free to run. Ideas for next steps: Outlook support, notifications,
Terms of Service summaries, and a native app.

## Credits

Built at SheHacks 2026 by:

| Role | Team member |
|---|---|
| UI/UX design (Hipster) | Andrea Jansen, Serena Wong |
| Project coordination (Hustler) | Jessica Zou |
| Development (Hacker) | Amy Lee |

The visual design and user journey come from Andrea and Serena's prototype in
[`docs/design/prototype/`](docs/design/prototype/). Breach data
from [Have I Been Pwned](https://haveibeenpwned.com). Company logos are generic letter
tiles, not brand artwork.
