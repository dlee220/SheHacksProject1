/**
 * Sample data for screenshots only (see isPreview() in app-data.ts: dev server + flag).
 * Uses the real, verified demo policy analyses from supabase/seed/analyses and the real
 * public breach records for these companies. The accounts and email labels are invented.
 */
import { mergeChunks } from "./policy/merge";
import { ChunkAnalysisSchema } from "./policy/types";
import { toAccountVM, type AppData } from "./app-data";
import { alertsFor } from "./alerts";
import ebay from "../supabase/seed/analyses/ebay.com.au.json";
import instagram from "../supabase/seed/analyses/instagram.com.json";
import kmart from "../supabase/seed/analyses/kmart.com.au.json";
import pinterest from "../supabase/seed/analyses/pinterest.com.json";
import sephora from "../supabase/seed/analyses/sephora.com.au.json";

const policy = (json: unknown, url: string) =>
  ({ analysis: mergeChunks([ChunkAnalysisSchema.parse(json)], url, 0), fetched_at: "2026-11-30T23:09:35Z" });

export function previewData(): AppData {
  const rows = [
    { id: "acc-sephora", domain: "sephora.com.au", company_name: "Sephora", status: "confirmed", risk_score: 45, risk_level: "medium",
      monitored: true, decision: "delete", email_count: 2, first_seen: "2024-03-02T00:00:00Z", last_seen: "2024-09-14T00:00:00Z", signals: ["verify", "birthday"],
      pii_findings: [{ type: "dob", source: "email", evidence: "Birthday email, 14 Sep 2024", seen_at: "2024-09-14" }] },
    { id: "acc-instagram", domain: "instagram.com", company_name: "Instagram", status: "confirmed", risk_score: 40, risk_level: "medium",
      monitored: true, decision: "keep", email_count: 6, first_seen: "2019-05-01T00:00:00Z", last_seen: "2026-11-20T00:00:00Z", signals: ["verify", "security"], pii_findings: [] },
    { id: "acc-pinterest", domain: "pinterest.com", company_name: "Pinterest", status: "confirmed", risk_score: 35, risk_level: "medium",
      monitored: true, decision: "delete", email_count: 3, first_seen: "2021-02-01T00:00:00Z", last_seen: "2025-01-10T00:00:00Z", signals: ["verify"], pii_findings: [] },
    { id: "acc-kmart", domain: "kmart.com.au", company_name: "Kmart", status: "confirmed", risk_score: 45, risk_level: "medium",
      monitored: false, decision: "keep", email_count: 4, first_seen: "2025-06-01T00:00:00Z", last_seen: "2026-10-03T00:00:00Z", signals: ["shipping", "receipt"],
      pii_findings: [{ type: "address", source: "email", evidence: "Shipping notice, 3 Oct 2026", seen_at: "2026-10-03" }] },
    { id: "acc-ebay", domain: "ebay.com.au", company_name: "eBay", status: "potential", risk_score: 20, risk_level: "low",
      monitored: true, decision: "keep", email_count: 2, first_seen: "2026-11-01T00:00:00Z", last_seen: "2026-11-30T00:00:00Z", signals: ["marketing"], pii_findings: [] },
  ];
  const policies: Record<string, ReturnType<typeof policy>> = {
    "sephora.com.au": policy(sephora, "https://www.sephora.com.au/privacy-policy"),
    "instagram.com": policy(instagram, "https://privacycenter.instagram.com/policy"),
    "pinterest.com": policy(pinterest, "https://policy.pinterest.com/en/privacy-policy"),
    "kmart.com.au": policy(kmart, "https://www.kmart.com.au/privacy-policy/"),
    "ebay.com.au": policy(ebay, "https://www.ebay.com.au/help/policies/member-behaviour-policies/user-privacy-notice-privacy-policy?id=4260"),
  };
  const breaches: Record<string, { name: string; title: string; date: string; dataClasses: string[] }[]> = {
    "sephora.com.au": [{ name: "Sephora", title: "Sephora", date: "2017-01-09", dataClasses: ["Dates of birth", "Email addresses", "Ethnicities", "Genders", "Names", "Physical attributes"] }],
    "instagram.com": [{ name: "Instagram", title: "Instagram", date: "2026-01-07", dataClasses: ["Display names", "Email addresses", "Geographic locations", "Phone numbers", "Usernames"] }],
  };
  const deletions: Record<string, Record<string, unknown>> = {
    "acc-sephora": { status: "requested", sent_at: "2026-11-28T00:00:00Z", follow_up_at: "2026-12-28T00:00:00Z" },
  };
  const accounts = rows.map((r) => toAccountVM(r, policies[r.domain], breaches[r.domain] ?? [], deletions[r.id]));
  return {
    userEmail: "jane@example.com",
    accounts,
    alerts: alertsFor(accounts, new Date("2026-12-01").getTime()),
    reviewed: [],
    mailboxes: [{ id: "mb-1", email: "jane@example.com", verifiedVia: "google", verified: true, scanEnabled: true, lastScanAt: "2026-11-30T23:14:18Z" }],
    preview: true,
    demo: false,
  };
}
