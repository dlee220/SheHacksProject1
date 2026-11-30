import { getDomain } from "tldts";
import { adminClient } from "./supabase/admin";
import { fetchMessages } from "./google";
import { summariseAccounts, type PiiType } from "./detect";
import { breachesForDomains, getAllBreaches } from "./hibp";
import { isNonCompanyDomain, mailboxProviderDomains } from "./domains";
import { scoreRisk, type PolicyAnalysis } from "./risk";

const POLICY_PII: Record<string, PiiType> = {
  name: "name", address: "address", dob: "dob", date_of_birth: "dob", phone: "phone", payment: "payment",
};

/**
 * Scan one Gmail mailbox and store the account inventory.
 * accessToken is the one-time token from the user's encrypted cookie; the caller revokes it afterwards.
 */
export async function scanMailbox(userId: string, mailboxId: string, accessToken: string) {
  const db = adminClient();

  const { data: mailbox } = await db.from("mailboxes")
    .select("id, email, scan_enabled").eq("id", mailboxId).eq("user_id", userId).single();
  if (!mailbox) throw new Error("Mailbox not found");
  if (!mailbox.scan_enabled) throw new Error("This address is verified but not connected for scanning");

  const [{ data: profile }, { data: allMailboxes }] = await Promise.all([
    db.from("profiles").select("full_name").eq("user_id", userId).single(),
    db.from("mailboxes").select("email").eq("user_id", userId),
  ]);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? null;
  // Never show as companies: the user's own custom domains (e.g. jane@janesmith.com)
  // and the mailbox provider itself (Google, for a Gmail inbox).
  const ownDomains = new Set([
    ...(allMailboxes ?? []).map((m) => getDomain(m.email.split("@")[1]) ?? "").filter(Boolean),
    ...mailboxProviderDomains(mailbox.email),
  ]);

  const messages = await fetchMessages(accessToken, {
    months: Number(process.env.SCAN_MONTHS ?? 36),
    max: Number(process.env.SCAN_MAX_MESSAGES ?? 1500),
  });
  const summaries = summariseAccounts(messages, { firstName, ownDomains });
  // messages (including bodies) go out of scope here and are never stored

  const domains = summaries.map((s) => s.domain);
  const [{ data: existing }, { data: policies }, breachMap] = await Promise.all([
    db.from("accounts").select("id, domain, status, user_confirmed, deletion_requests(id)")
      .eq("mailbox_id", mailboxId).eq("user_id", userId),
    db.from("policies").select("domain, analysis").in("domain", domains.length ? domains : ["-"]),
    getAllBreaches().then((all) => breachesForDomains(all, domains)).catch(() => new Map()),
  ]);
  const prev = new Map((existing ?? []).map((e) => [e.domain, e]));
  const policyBy = new Map((policies ?? []).map((p) => [p.domain, p.analysis as PolicyAnalysis]));

  for (const s of summaries) {
    const before = prev.get(s.domain);
    // Respect the user's own answers: "Not mine" stays hidden, "I have an account" stays confirmed.
    const status = before?.status === "not_mine" ? "not_mine"
      : before?.user_confirmed ? "confirmed" : s.status;

    const policy = policyBy.get(s.domain) ?? null;
    const policyPii = (policy?.data_collected ?? []).map((d) => POLICY_PII[d]).filter(Boolean) as PiiType[];
    const breaches = (breachMap.get(s.domain) ?? []).map((b: { DataClasses: string[] }) => ({ dataClasses: b.DataClasses }));
    const risk = scoreRisk({ pii: s.pii.map((p) => p.type), policy, breaches });

    const { data: acc, error } = await db.from("accounts").upsert({
      user_id: userId, mailbox_id: mailboxId, domain: s.domain, company_name: s.companyName,
      status, signals: s.signals, email_count: s.emailCount,
      first_seen: s.firstSeen, last_seen: s.lastSeen,
      risk_score: risk.score, risk_level: risk.level, updated_at: new Date().toISOString(),
    }, { onConflict: "mailbox_id,domain" }).select("id").single();
    if (error || !acc) throw error ?? new Error("Failed to save account");

    const findings = [
      ...s.pii.map((p) => ({ type: p.type, source: "email", evidence: p.evidence, seen_at: p.seenAt })),
      ...policyPii.map((t) => ({ type: t, source: "policy", evidence: "Listed in their privacy policy", seen_at: null })),
    ].map((f) => ({ ...f, user_id: userId, account_id: acc.id }));
    if (findings.length) {
      await db.from("pii_findings").upsert(findings, { onConflict: "account_id,type,source" });
    }
  }

  // Remove rows that today's rules no longer count as companies (e.g. a sign-in relay or the
  // mailbox provider found by an older version). Never touch rows the user confirmed or that
  // have a deletion request, and keep companies that just weren't in this scan's date window.
  const stale = (existing ?? []).filter((e) =>
    isNonCompanyDomain(e.domain, ownDomains) && !e.user_confirmed && !(e.deletion_requests?.length));
  if (stale.length) {
    await db.from("accounts").delete().eq("user_id", userId).in("id", stale.map((e) => e.id));
  }

  await db.from("mailboxes").update({ last_scan_at: new Date().toISOString() }).eq("id", mailboxId);

  return {
    messagesScanned: messages.length,
    confirmed: summaries.filter((s) => s.status === "confirmed").length,
    potential: summaries.filter((s) => s.status === "potential").length,
  };
}
