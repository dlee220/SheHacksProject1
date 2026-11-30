import { z } from "zod";

/**
 * Policy analysis formats. See .claude/skills/policy-analysis/references/schema.md.
 *
 * ChunkAnalysis is what Claude returns for ONE chunk of policy text (enforced with
 * structured outputs). Each answer travels with its own quote so it can be validated.
 * PolicyAnalysis is the merged, validated result stored in policies.analysis.
 */

export const DATA_TYPES = [
  "name", "email", "phone", "address", "dob", "payment", "government_id", "location",
  "contacts", "biometrics", "health", "financial", "device_identifiers",
  "browsing_activity", "purchase_history", "photos_media", "messages", "other",
] as const;
export type DataType = (typeof DATA_TYPES)[number];

export const CONTROL_TYPES = [
  "ad_personalisation", "marketing_emails", "data_sharing", "location", "other",
] as const;

const YesNo = z.enum(["yes", "no", "not_stated"]);
export type YesNoAnswer = z.infer<typeof YesNo>;
const Quote = z.string().nullable().describe("Exact quote copied character for character from the policy text, at most 300 characters, or null");

export const ChunkAnalysisSchema = z.object({
  policy_last_updated: z.object({
    date: z.string().nullable().describe("ISO date (YYYY-MM-DD) the policy says it was last updated or effective, or null"),
    quote: Quote,
  }),
  policy_region: z.enum(["AU", "global", "US", "other", "not_stated"]),
  data_collected: z.array(z.object({ type: z.enum(DATA_TYPES), quote: z.string() })),
  sells_data: z.object({ answer: YesNo, quote: Quote }),
  shares_for_ads: z.object({ answer: YesNo, quote: Quote }),
  data_stored_overseas: z.object({ answer: YesNo, countries: z.array(z.string()), quote: Quote }),
  retention_after_deletion: z.object({
    summary: z.string().nullable().describe("Plain-English summary of what happens to data after the account is closed, or null"),
    quote: Quote,
  }),
  deletion_method: z.object({ answer: z.enum(["self_serve", "email", "form", "not_stated"]), quote: Quote }),
  deletion_url: z.object({ url: z.string().nullable(), quote: Quote }),
  privacy_contact_email: z.object({ email: z.string().nullable(), quote: Quote }),
  governing_law: z.object({ law: z.string().nullable(), quote: Quote }),
  user_controls: z.array(z.object({
    control: z.enum(CONTROL_TYPES),
    how: z.string().describe("One plain sentence: what the user can do and where"),
    url: z.string().nullable(),
    quote: z.string(),
  })),
  notes: z.string(),
});
export type ChunkAnalysis = z.infer<typeof ChunkAnalysisSchema>;

export type PolicyStatus = "ok" | "policy_not_found" | "needs_browser" | "analysis_failed";

/** Stored in policies.analysis. Matches references/schema.md, plus the Phase 2 additions. */
export interface PolicyAnalysis {
  status: PolicyStatus;
  policy_url: string | null;
  policy_region: "AU" | "global" | "US" | "other" | "not_stated";
  policy_last_updated: string | null;
  data_collected: { type: DataType; quote: string }[];
  sells_data: YesNoAnswer;
  shares_for_ads: YesNoAnswer;
  retention_after_deletion: string;            // summary or "not_stated"
  deletion_method: "self_serve" | "email" | "form" | "not_stated";
  deletion_url: string | null;
  privacy_contact_email: string | null;
  data_stored_overseas: YesNoAnswer;
  overseas_countries: string[];
  governing_law: string;                       // or "not_stated"
  user_controls: { control: (typeof CONTROL_TYPES)[number]; how: string; url: string | null; quote: string }[];
  evidence: Partial<Record<
    "policy_last_updated" | "sells_data" | "shares_for_ads" | "retention_after_deletion" | "deletion_method"
    | "deletion_url" | "privacy_contact_email" | "data_stored_overseas" | "governing_law", string>>;
  notes: string;
  /** Set when the policy text changed since the previous analysis (UI: "Policy changed since …"). */
  policy_changed_at?: string;
  /** Quotes dropped because they weren't found in the policy text (count only, for prompt tuning). */
  dropped_quotes?: number;
}

/** A not-analysed result for statuses other than "ok". */
export function emptyAnalysis(status: PolicyStatus, policyUrl: string | null, notes = ""): PolicyAnalysis {
  return {
    status, policy_url: policyUrl, policy_region: "not_stated", policy_last_updated: null,
    data_collected: [], sells_data: "not_stated", shares_for_ads: "not_stated",
    retention_after_deletion: "not_stated", deletion_method: "not_stated", deletion_url: null,
    privacy_contact_email: null, data_stored_overseas: "not_stated", overseas_countries: [],
    governing_law: "not_stated", user_controls: [], evidence: {}, notes,
  };
}

/** Collected types that map to pii_findings.type (source = 'policy'). */
const PII_FROM_POLICY: Partial<Record<DataType, "name" | "address" | "dob" | "phone" | "payment">> = {
  name: "name", address: "address", dob: "dob", phone: "phone", payment: "payment",
};
export function policyPiiTypes(a: { data_collected?: PolicyAnalysis["data_collected"] } | null | undefined) {
  const out = new Set<"name" | "address" | "dob" | "phone" | "payment">();
  for (const d of a?.data_collected ?? []) {
    const t = PII_FROM_POLICY[d.type];
    if (t) out.add(t);
  }
  return [...out];
}

export const POLICY_PII_EVIDENCE = "Their privacy policy says they collect this";
