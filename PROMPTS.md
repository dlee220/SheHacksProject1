# Prompts for Claude Code

Paste these one at a time. Wait for each phase to finish and test it before the next.

## 1. Kick-off and setup
Read CLAUDE.md, README.md and docs/BUILD_PLAN.md. This backend has never been run.
Do Phase 0: install, run the tests and typecheck, then walk me through Supabase and
Google Cloud setup one step at a time, waiting for me to confirm each step.
Then add sign-in, the auth callback and middleware, and help me run a real scan of
my demo Gmail inbox. Fix whatever breaks.

## 2. UI
Do Phase 1 from docs/BUILD_PLAN.md. Before writing code, propose a short design plan
(palette, type, layout of the Accounts screen) that fits CLAUDE.md's UI section and
wait for my OK. Then build the screens against the existing API routes.

## 3. Policy analysis
Do Phase 2. Start by showing me the JSON schema and the prompt, then test it on
three real privacy policies and show me the results before wiring it into the app.

## 4. Deletion
Do Phase 3. Show me a sample generated deletion request before building the flow.

## 5. Demo
Do Phase 4, then give me a 2-minute demo script that answers
"Where is my information stored online, and how do I delete it?"
