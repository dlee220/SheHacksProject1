# Prompts for Claude Code (on the web)

We build in Claude Code on the web (claude.ai/code) and test on Vercel. There is no
localhost. Paste these one at a time. After each phase, Claude Code pushes a branch;
merge it (or ask Claude Code to open a PR), let Vercel deploy, and test on the
production URL before the next prompt.

**What Claude Code can and can't do here:** it can install packages, run
`npm run typecheck`, `npm run test:detect` and `npm run build`, and push. It can't see
your Supabase, Google Cloud or Vercel dashboards, has none of your secrets, and can't
sign in to the deployed app. So anything that needs real services, you test in the
browser and paste back what you see (the error text, the JSON from `/dashboard`, or
lines from Vercel → Logs). Never paste secrets, refresh tokens or email content into
the chat.

## 0. Kick-off and setup (done)
Read CLAUDE.md, README.md and docs/BUILD_PLAN.md. This backend has never been run.
I'm using Claude Code on the web and will test on Vercel, not localhost. Do Phase 0:
install, run the tests and typecheck, then add sign-in, the auth callback and
middleware, using NEXT_PUBLIC_APP_URL for all redirects. Then give me a step-by-step
checklist for setting up Supabase, Google Cloud and Vercel environment variables with
my Vercel URL.

## 0b. Smoke test on Vercel
My Vercel URL is https://YOUR-APP.vercel.app and the env vars are set. I ran the
smoke test in README §6. Here's what happened at each step: [paste results or errors,
and any Vercel log lines]. Fix whatever broke and tell me what to re-test.

## 1. UI
Do Phase 1 from docs/BUILD_PLAN.md. Before writing code, propose a short design plan
(palette, type, layout of the Accounts screen) that fits CLAUDE.md's UI section and
wait for my OK. Then build the screens against the existing API routes. Since I can't
run it locally, take Playwright screenshots at 390px wide in light and dark mode
(with mocked data) so I can review the design before I deploy.

## 2. Policy analysis
Do Phase 2. Start by showing me the JSON schema and the prompt, then test it on
three real privacy policies and show me the results before wiring it into the app.
(I'll add ANTHROPIC_API_KEY and ANTHROPIC_MODEL in Vercel. If the cloud session has
no key, write the test as a script I can trigger, or run it against saved policy text.)

## 3. Deletion
Do Phase 3. Show me a sample generated deletion request before building the flow.

## 4. Demo
Do Phase 4, then give me a 2-minute demo script that answers
"Where is my information stored online, and how do I delete it?"
