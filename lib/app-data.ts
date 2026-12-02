import { cache } from "react";
import { cookies } from "next/headers";
import { DEMO_COOKIE, isDemoCookie } from "./demo";
import { createClient } from "./supabase/server";
import { breachesForDomains, getAllBreaches } from "./hibp";
import { categoryFor, logoTile } from "./categories";
import { alertsFor, type AlertVM } from "./alerts";
import type { AccountVM, BreachVM, MailboxVM } from "./app-types";
import type { PiiType } from "./detect";
import type { PolicyAnalysis } from "./policy/types";

export interface AppData {
  userEmail: string;
  accounts: AccountVM[];        // excludes "not mine"
  alerts: AlertVM[];            // all alerts; screens filter by monitored + reviewed
  reviewed: string[];
  mailboxes: MailboxVM[];
  preview: boolean;
  /** Public demo (sample data, nothing saved). Screens show a "Demo" label. */
  demo: boolean;
}

/**
 * Screenshot mode with sample data. Works only under `next dev` (NODE_ENV=development)
 * AND with OPTAWAY_PREVIEW=1, so it can never switch on in a Vercel production build.
 */
export function isPreview(): boolean {
  return process.env.NODE_ENV === "development" && process.env.OPTAWAY_PREVIEW === "1";
}

type Row = Record<string, unknown>;

export function toAccountVM(row: Row, policy: { analysis: PolicyAnalysis | null; fetched_at: string | null } | undefined, breaches: BreachVM[], deletion: Row | undefined = undefined): AccountVM {
  const name = String(row.company_name);
  const findings = (row.pii_findings as Row[] | undefined) ?? [];
  const analysis = policy?.analysis ?? null;
  return {
    id: String(row.id),
    domain: String(row.domain),
    name,
    status: row.status === "potential" ? "potential" : "confirmed",
    userConfirmed: Boolean(row.user_confirmed),
    category: categoryFor(String(row.domain)),
    tile: logoTile(name),
    risk: { score: Number(row.risk_score ?? 0), level: (row.risk_level as AccountVM["risk"]["level"]) ?? "low" },
    monitored: row.monitored === undefined ? true : Boolean(row.monitored),
    decision: (["keep", "later", "delete"].includes(String(row.decision)) ? row.decision : "keep") as AccountVM["decision"],
    emailCount: Number(row.email_count ?? 0),
    firstSeen: (row.first_seen as string) ?? null,
    lastSeen: (row.last_seen as string) ?? null,
    signals: (row.signals as string[]) ?? [],
    emailEvidence: findings.filter((f) => f.source === "email")
      .map((f) => ({ type: f.type as PiiType, evidence: String(f.evidence), seenAt: (f.seen_at as string) ?? null })),
    policy: analysis?.status === "ok" ? analysis : null,
    policyStatus: analysis?.status ?? null,
    policyCheckedAt: policy?.fetched_at ?? null,
    breaches,
    deletion: deletion ? {
      status: (["not_started", "requested", "confirmed_deleted", "no_response"].includes(String(deletion.status)) ? deletion.status : "not_started") as "not_started",
      sentAt: (deletion.sent_at as string) ?? null,
      followUpAt: (deletion.follow_up_at as string) ?? null,
    } : null,
  };
}

/** Everything the signed-in user's screens need, or null when signed out. Cached per request. */
export const loadAppData = cache(loadAppDataUncached);
async function loadAppDataUncached(): Promise<AppData | null> {
  if (isPreview()) return (await import("./preview-data")).previewData();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    // Public demo: invented sample data only, never a real user's rows.
    if (isDemoCookie((await cookies()).get(DEMO_COOKIE)?.value)) {
      return { ...(await import("./preview-data")).previewData(), demo: true };
    }
    return null;
  }

  // Reads go through the user's own session, so row-level security applies.
  const [accRes, mbRes, revRes, delRes] = await Promise.all([
    supabase.from("accounts").select("*, pii_findings(type, source, evidence, seen_at)").neq("status", "not_mine")
      .order("risk_score", { ascending: false }),
    supabase.from("mailboxes").select("id, email, verified_via, verified_at, scan_enabled, last_scan_at").order("created_at"),
    supabase.from("alert_reviews").select("alert_key"), // table may not exist before migration 003: treated as empty
    supabase.from("deletion_requests").select("account_id, status, sent_at, follow_up_at, created_at").order("created_at"),
  ]);
  // Latest request per account wins.
  const deletionBy = new Map(((delRes.data ?? []) as Row[]).map((d) => [String(d.account_id), d]));
  const rows = (accRes.data ?? []) as Row[];
  const domains = [...new Set(rows.map((r) => String(r.domain)))];

  const [{ data: policies }, catalogue] = await Promise.all([
    supabase.from("policies").select("domain, analysis, fetched_at").in("domain", domains.length ? domains : ["-"]),
    getAllBreaches().then((all) => breachesForDomains(all, domains)).catch(() => new Map()),
  ]);
  const policyBy = new Map((policies ?? []).map((p) => [String(p.domain), p as { analysis: PolicyAnalysis | null; fetched_at: string | null }]));

  const accounts = rows.map((r) => toAccountVM(r, policyBy.get(String(r.domain)),
    ((catalogue.get(String(r.domain)) ?? []) as { Name: string; Title: string; BreachDate: string; DataClasses: string[] }[])
      .map((b) => ({ name: b.Name, title: b.Title, date: b.BreachDate, dataClasses: b.DataClasses })),
    deletionBy.get(String(r.id))));

  return {
    userEmail: user.email ?? "",
    accounts,
    alerts: alertsFor(accounts),
    reviewed: revRes.error ? [] : (revRes.data ?? []).map((r) => String(r.alert_key)),
    mailboxes: ((mbRes.data ?? []) as Row[]).map((m) => ({
      id: String(m.id), email: String(m.email), verifiedVia: (m.verified_via as string) ?? null,
      verified: Boolean(m.verified_at), scanEnabled: Boolean(m.scan_enabled), lastScanAt: (m.last_scan_at as string) ?? null,
    })),
    preview: false,
    demo: false,
  };
}

/**
 * Alerts that count as "new" (the bell badge): breaches and policy changes for watched
 * accounts, not yet reviewed. Recommended reviews wait on the Radar without counting.
 */
export function openAlerts(d: Pick<AppData, "alerts" | "accounts" | "reviewed">): AlertVM[] {
  const monitored = new Set(d.accounts.filter((a) => a.monitored).map((a) => a.id));
  const reviewed = new Set(d.reviewed);
  return d.alerts.filter((e) => e.type !== "Recommended reviews" && monitored.has(e.accountId) && !reviewed.has(e.key));
}
