---
name: privacy-guard
description: Privacy and security checklist for this app, which reads people's Gmail to find where their personal information is stored. Use this skill before finishing ANY change that touches email fetching or scanning, detection rules, tokens or OAuth, the database schema or Supabase queries, API routes, breach lookups, logging, calls to the Claude API, or anything that stores, displays or sends user data. Also use it when reviewing a pull request, adding a new table or column, adding a third-party service, or when the user asks "is this safe?" or "check privacy". When in doubt about whether a change touches user data, run it.
---

# Privacy guard

This app asks people to trust it with their inbox. A single leak would defeat the
whole point of the product, so every change that touches user data gets checked
against the rules below before it is considered done.

The rules also live in `CLAUDE.md`. This skill is how you **verify** them.

## When to run

Run the checklist at the end of a task, before telling the user it's finished, if the
change touched any of: `lib/google.ts`, `lib/scan.ts`, `lib/detect.ts`, `lib/hibp.ts`,
`lib/crypto.ts`, `lib/verify-email.ts`, `lib/supabase/*`, `app/api/*`,
`supabase/schema.sql`, any new table or column, any `console.*` call near user data,
any new external API call, or any screen that shows evidence, emails or breach data.

## The checklist

Work through every item. For each one, actually look (read the diff, run the grep);
don't tick it from memory.

### 1. No email content is stored
Only derived labels may be saved (e.g. "Shipping notice, 8 Mar 2025"). Subjects,
snippets, bodies, sender display names of people, and message IDs must never reach
the database.

```bash
grep -rnE "subject|snippet|body|messageId|message_id" lib app supabase --include=*.ts --include=*.sql | grep -iE "insert|upsert|update|create table|add column"
```
Any hit needs a justification or a fix. New columns must hold labels, flags, counts
or dates, never raw text from an email.

### 2. Nothing sensitive is logged
No `console.*` (or any logger) may print email content, tokens, codes, full email
addresses of other people, or whole API responses from Gmail or HIBP.

```bash
grep -rnE "console\.(log|info|warn|error|debug)" lib app
```
For each hit near user data: log an error message or a count, never the object.
`console.error("scan failed", e)` is fine only if `e` can't contain email content;
prefer `e.message`.

### 3. Gmail access is one-time; no tokens are stored
- Google OAuth asks for `access_type: "online"` only. Never `offline`, never a refresh
  token. If Google returns one anyway, it is revoked immediately (`exchangeCode`).
- The access token lives **only** in the encrypted, httpOnly cookie from
  `lib/gmail-access.ts` (`sealGmailAccess`), with path `/api/scan`, an expiry of up to
  about an hour, and a binding to the signed-in user and mailbox. It is never written
  to the database, returned in a response body, put in a URL, or logged.
- `/api/scan` revokes the token with Google (`revokeToken`) and clears the cookie after
  **every** scan, on success and on failure. Any other path that ends a connection
  without scanning (e.g. a failed mailbox save in the callback) also revokes.
- `mailbox_secrets` holds only verification-code hashes. It has RLS enabled and
  **no policies**; never add one, and never add a token column to it or any table.
- No API route returns a code hash or anything from `mailbox_secrets`, and nothing
  from it is imported into a client component.

```bash
grep -rn "access_type" lib                         # must be "online" only
grep -rnE "refresh_token|refreshToken" app lib     # only the revoke-if-returned guard
grep -rnE "access_?[tT]oken" app lib | grep -viE "gmail-access|google\.ts|scan\.ts|api/scan|google/callback"  # expect no output
grep -rn "mailbox_secrets" app lib supabase        # verify codes only, no token columns
grep -rnE "revokeToken" app lib                    # scan route (success + failure) and callback
```

### 4. Breach lookups only for verified addresses
Every call to `breachesForEmail()` must be reached only for mailboxes where
`verified_at` is not null **and** `user_id` is the signed-in user. Trace each call.
This rule is what stops the app being used to look up someone else's history.

### 5. No account enumeration
The app must never contact a third-party company's sign-up, login, password-reset
or "check username" endpoints to find out whether an address has an account.
Detection comes only from the user's own mailbox, their own exports, or breach data
for their verified addresses.

### 6. Every service-role query is scoped to the user
`adminClient()` bypasses RLS. Every read, update and delete through it must filter on
the signed-in user's id (`.eq("user_id", user.id)`), or on a row already proven to
belong to them. IDs from the request body or URL are never trusted on their own.

```bash
grep -rn "adminClient()" app lib
```
For each, check the queries that follow.

### 7. API routes check the user first
Each route in `app/api/` must: get the user with `currentUser()` (or
`supabase.auth.getUser()`), return 401 if missing, then validate input before using
it. No route performs work for an unauthenticated caller, except the OAuth callback,
which must verify the `state` cookie.

### 8. What goes to the Claude API
Allowed: public privacy-policy text, company names and domains, the user's name and
the account email address for a deletion request.
Never: email bodies or subjects, the user's DOB, home address, phone or card
details, tokens, or breach data tied to the user.

### 9. New data has a reason and an exit
For any new table or column:
- Can we store something less specific? (a flag instead of the value, a month
  instead of a date)
- Does it cascade on delete from `auth.users` or `mailboxes`, so that removing a
  mailbox or account removes everything derived from it?
- Does it have RLS enabled, with a select policy limited to `auth.uid() = user_id`
  if users need to read it?

### 10. Secrets and config
- No keys, client secrets or tokens in code, tests, docs or commits. Env vars only.
- Only truly public values use the `NEXT_PUBLIC_` prefix (Supabase URL and anon key,
  app URL). Never the service role key, Google secret, HIBP key, Resend key,
  encryption key or Anthropic key.

```bash
grep -rnE "(sk-|eyJ[a-zA-Z0-9]{20,}|AIza|re_[A-Za-z0-9]{10,})" --exclude-dir=node_modules --exclude-dir=.next .
```

### 11. Honest UI
- Every claim about a company shows its evidence ("Why we think this").
- Potential accounts are labelled as uncertain.
- Demo data (e.g. `HIBP_DEMO_MODE`) is labelled as demo on screen.
- Copy near "Connect Gmail" accurately says what is read and what is stored.

## Reporting

After the checklist, add a short section to your final message:

```
Privacy guard
- Checked: 1–11
- Fixed: <what you changed, with file:line>
- Needs a decision: <anything you weren't sure about, or "nothing">
```

If an item fails, fix it before finishing. If fixing it would change product
behaviour (for example, removing a field the user asked for), stop and ask the user,
explaining the risk in plain words.
