# Policy analysis schema

Store this object in `policies.analysis`. Every answer that isn't `"not_stated"`
has an `evidence` entry with an exact quote (max 300 characters) copied from the
policy text.

```json
{
  "status": "ok",
  "policy_url": "https://example.com/privacy",
  "policy_region": "AU | global | US | other | not_stated",
  "policy_last_updated": "2025-03-01 (date the policy states), or null",
  "data_collected": [
    { "type": "address", "quote": "..." }
  ],
  "sells_data": "yes | no | not_stated",
  "shares_for_ads": "yes | no | not_stated",
  "retention_after_deletion": "plain-English summary, or \"not_stated\"",
  "deletion_method": "self_serve | email | form | not_stated",
  "deletion_url": "https://... or null",
  "privacy_contact_email": "privacy@example.com or null",
  "data_stored_overseas": "yes | no | not_stated",
  "overseas_countries": ["United States"],
  "governing_law": "e.g. Australian Privacy Act 1988, GDPR, CCPA, or \"not_stated\"",
  "user_controls": [
    { "control": "ad_personalisation | marketing_emails | data_sharing | location | other",
      "how": "one plain sentence", "url": "https://... or null", "quote": "..." }
  ],
  "evidence": {
    "sells_data": "exact quote",
    "shares_for_ads": "exact quote",
    "retention_after_deletion": "exact quote",
    "deletion_method": "exact quote",
    "deletion_url": "exact quote containing or describing the URL",
    "privacy_contact_email": "exact quote containing the email",
    "data_stored_overseas": "exact quote",
    "governing_law": "exact quote",
    "policy_last_updated": "exact quote"
  },
  "notes": "anything a reader should know, e.g. 'Group-wide policy covering 12 brands'",
  "policy_changed_at": "ISO time, set when the text changed since the last analysis",
  "dropped_quotes": 0
}
```

The TypeScript source of truth is `lib/policy/types.ts` (`PolicyAnalysis` for this
stored shape, `ChunkAnalysisSchema` for what Claude returns per chunk).
`user_controls` lists only settings the policy explicitly offers, each with a quote; a
`url` is kept only if it appears in the policy text.

`status` values: `ok`, `policy_not_found`, `needs_browser`, `analysis_failed`.

## data_collected vocabulary

Use only these values:

`name`, `email`, `phone`, `address`, `dob`, `payment`, `government_id`, `location`,
`contacts`, `biometrics`, `health`, `financial`, `device_identifiers`,
`browsing_activity`, `purchase_history`, `photos_media`, `messages`, `other`

Mapping to `pii_findings.type` (source = 'policy'):
`name`→name, `phone`→phone, `address`→address, `dob`→dob, `payment`→payment.
The rest are shown on the account screen but don't create `pii_findings` rows.

## Example (abridged)

```json
{
  "status": "ok",
  "policy_url": "https://shop.example.com.au/privacy",
  "policy_region": "AU",
  "data_collected": [
    { "type": "name", "quote": "We collect your name, email address and delivery address" },
    { "type": "address", "quote": "We collect your name, email address and delivery address" },
    { "type": "dob", "quote": "your date of birth, if you join our rewards program" }
  ],
  "sells_data": "no",
  "shares_for_ads": "yes",
  "retention_after_deletion": "Kept for up to 7 years after account closure for legal and tax reasons",
  "deletion_method": "email",
  "deletion_url": null,
  "privacy_contact_email": "privacy@shop.example.com.au",
  "data_stored_overseas": "yes",
  "overseas_countries": ["United States", "Philippines"],
  "governing_law": "Australian Privacy Act 1988",
  "evidence": {
    "sells_data": "We do not sell your personal information.",
    "shares_for_ads": "We share information with advertising partners to show you relevant ads",
    "retention_after_deletion": "we may retain records for up to 7 years after your account is closed",
    "deletion_method": "To request deletion, email privacy@shop.example.com.au",
    "privacy_contact_email": "email privacy@shop.example.com.au",
    "data_stored_overseas": "may be disclosed to service providers in the United States and the Philippines",
    "governing_law": "in accordance with the Privacy Act 1988 (Cth)"
  },
  "notes": ""
}
```
