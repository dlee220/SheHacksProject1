---
name: policy-analysis
description: How this app finds, reads and analyses companies' privacy policies so users can see what each company collects, whether it sells or shares data, and how to delete their account. Use this skill whenever working on anything under lib/policy/, the analyse-policies script, the policies table, the Claude prompt or JSON schema for policy analysis, the policy summary on the account screen, or when the user asks to analyse, summarise, screen or compare privacy policies, terms of service or data practices, even if they don't say "policy analysis".
---

# Policy analysis

Goal: for each company a user has an account with, answer in plain words
**what they collect, what they do with it, and how to get out**, with an exact quote
from the policy as proof for every answer.

Results are cached per domain in the `policies` table and shared across all users,
so each policy is analysed once and re-checked only when its text changes.

## Pipeline

```
find URL → fetch → extract text → hash → (unchanged? stop) → chunk → analyse each chunk
→ merge → validate quotes → store → re-score accounts for that domain
```

### 1. Find the policy URL
Try in order, stop at the first page that looks like a privacy policy (title or
first heading contains "privacy"):
1. `https://<domain>/privacy`, `/privacy-policy`, `/legal/privacy`,
   `/privacy-notice`, `/legal/privacy-policy`
2. The homepage: the first `<a>` whose text or href contains "privacy"
   (footer links are usually last; search the whole document).
3. Give up with status `policy_not_found`. Never guess a URL into the results.

If a company has regional policies, prefer, in order: Australia, then global or
international, then US. Record which one you used.

### 2. Fetch politely
- Check `robots.txt` and skip disallowed paths.
- At most 1 request per second per domain; cache responses.
- Identify the app in the User-Agent.
- Follow redirects; record the final URL.
- Some policies need JavaScript to render. If the extracted text is under ~500
  words, mark `needs_browser` rather than analysing a fragment.

### 3. Extract clean text
Use `@mozilla/readability` with `jsdom`. Keep headings (they help chunking and
quoting). Normalise whitespace. Store `content_hash` = sha256 of the normalised text.
If the hash matches the stored one, skip analysis and only update `fetched_at`.
If it changed, keep the old analysis until the new one validates, then replace it
and set a "policy changed" flag the UI can show.

### 4. Chunk long policies
Split on headings into chunks of roughly 3,000–4,000 words, never mid-sentence.
Analyse each chunk with the same prompt, then merge.

### 5. Analyse
- Code: `lib/policy/analyse.ts` (call), `lib/policy/prompt.ts` (system prompt),
  `lib/policy/types.ts` (`ChunkAnalysisSchema`).
- Model name from `ANTHROPIC_MODEL` (never hard-coded).
- **Structured outputs** (`client.beta.messages.parse` + `betaZodOutputFormat`) enforce
  the JSON shape, so there are no code fences to strip. Each answer carries its own
  quote (`{ answer, quote }`) so it can be validated before merging.
- **Don't set `temperature`**: current Claude models reject sampling parameters with
  a 400. Use `output_config.effort` (`medium`) instead.
- `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) re-runs a declined
  request on Anthropic's recommended fallback model. Check `stop_reason` for `refusal`
  before using the output.

### 6. Merge chunk results
- `data_collected`: union of all chunks, each item keeping its own quote.
- Yes/no fields: `"yes"` from any chunk wins over `"no"`, and either wins over
  `"not_stated"`. If chunks say both yes and no (e.g. "we don't sell, but we share
  for advertising"), keep the field-specific answer that is most protective of
  the user and keep both quotes.
- Text fields (retention, contact email, deletion URL): take the most specific
  answer; prefer one with a concrete number, address or URL.

### 7. Validate every quote
Code: `lib/policy/merge.ts` (`validateChunk` runs per chunk, before merging, so a
bad quote in one chunk can't knock out a good answer from another).
For each answer with a quote, check the quote appears in the policy text after
normalising whitespace, quote marks and case. If it doesn't, set that field to
`"not_stated"` and drop the quote. **Never show the user a quote that isn't in the
source.** Log the count of dropped quotes (not the text) so prompts can be improved.

### 8. Store and re-score
Upsert into `policies` (domain, url, content_hash, analysis, fetched_at), then
recompute `risk_score` / `risk_level` for **the signed-in user's** accounts with that
domain (`lib/risk.ts`), and upsert their `pii_findings` rows with `source = 'policy'`
for collected types that map to name, address, dob, phone or payment. Other users'
accounts are re-scored on their next scan (which reads `policies`): hard rule 6 says
service-role queries must filter by the signed-in user's id.

Entry points: `analyseDomainForUser()` in `lib/policy/index.ts`, called by
`POST /api/policies/analyse` (only domains from the user's own accounts).
Offline tests: `npm run test:policy`.

## How to interpret policies

These are the judgement calls that make results consistent:

- **sells_data = yes** when the policy says it sells personal information, discloses
  it "for monetary or other valuable consideration", or lists categories under a
  CCPA-style "sold" heading. "We do not sell your personal information" = **no**.
- **shares_for_ads = yes** when data is shared with advertising partners, ad
  networks, or used for "targeted", "interest-based" or "cross-context behavioural"
  advertising, or "shared" under CCPA. Sharing with service providers who only act
  on the company's behalf (hosting, payments, delivery) is **not** ads sharing.
- **deletion_method**:
  - `self_serve`: the policy describes deleting the account yourself in settings or
    links a deletion page.
  - `form`: a web form or privacy request portal.
  - `email`: only an email address or "contact us".
  - `not_stated`: the policy doesn't say how.
- **retention_after_deletion**: what happens after the account is closed. Short
  plain summary ("Kept up to 7 years for legal reasons"). "As long as necessary"
  alone counts as vague: summarise it as "No fixed period stated".
- **data_stored_overseas = yes** when the policy says data may be sent to, stored or
  processed in other countries (Australian policies list these under cross-border
  disclosure). Record the countries if named.
- **data_collected** uses only the fixed vocabulary in `references/schema.md`.
  "Contact details" alone doesn't prove address; only include `address` if
  postal, delivery, billing or home address is mentioned.
- Generic parent-company policies covering many brands still count; note it in
  `notes`.

## How to show results in the UI

Each field becomes one plain sentence with the quote one tap away:

| Field | Example line |
|---|---|
| user_controls item | "You can turn off personalised ads: Settings > Privacy." (+ link) |
| policy_last_updated | "Policy last updated March 2025." |
| sells_data = yes | "Says it sells your personal information." |
| sells_data = no | "Says it doesn't sell your personal information." |
| shares_for_ads = yes | "Shares your data with advertisers." |
| deletion_method = self_serve | "You can delete your account yourself." |
| anything = not_stated | "Their policy doesn't say whether …" |

Never present a `not_stated` answer as a "no". Show "Policy checked <date>" and the
policy link. Add: "This is a summary to help you decide, not legal advice."

## Edge cases

| Situation | What to do |
|---|---|
| No policy found | status `policy_not_found`; UI: "We couldn't find their privacy policy." |
| Text too short / JS-only | status `needs_browser`; retry later with a headless browser |
| PDF policy | Extract text from the PDF, then continue normally |
| Not in English | Analyse as normal; quotes stay in the original language, summaries in English |
| Several regional policies | Australia > global > US; record which one in `notes` |
| Analysis JSON invalid twice | status `analysis_failed`; never store partial guesses |
