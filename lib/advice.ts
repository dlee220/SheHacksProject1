import type { AccountVM } from "./app-types";
import type { DataType } from "./policy/types";
import { DATA_LABEL } from "./policy-view";

/**
 * Keep / delete advice. Fixed rules decide; the policy analysis only supplies facts.
 * Every reason links to its evidence (email label, policy quote or breach), and the
 * user always makes the final call.
 */

export type Verdict = "consider_deleting" | "tighten" | "low_concern" | "unknown";

export interface Reason { text: string; evidence: { kind: "quote" | "email" | "breach"; text: string } | null }
export interface Step { text: string; url: string | null; quote: string | null }
export interface DeletionRoute {
  method: "self_serve" | "form" | "email" | "not_stated";
  text: string;
  url: string | null;
  email: string | null;
  quote: string | null;
}
export interface Advice { verdict: Verdict; headline: string; reasons: Reason[]; steps: Step[]; deletion: DeletionRoute }

export const VERDICT_LABEL: Record<Verdict, string> = {
  consider_deleting: "Consider deleting",
  tighten: "Keep, but tighten settings",
  low_concern: "Low concern",
  unknown: "Not enough information yet",
};

const SENSITIVE_EMAIL = new Set(["dob", "address", "payment"]);
const SENSITIVE_POLICY: DataType[] = ["dob", "address", "payment", "government_id", "biometrics", "health", "financial"];
const SENSITIVE_LEAKS = ["Dates of birth", "Physical addresses", "Phone numbers", "Passwords", "Credit cards", "Partial credit card data"];

export function monthsSince(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return isNaN(t) ? null : (now - t) / (30.44 * 86_400_000);
}

export function adviceFor(a: AccountVM, now = Date.now()): Advice {
  const p = a.policy;
  const reasons: Reason[] = [];
  const steps: Step[] = [];

  const idle = monthsSince(a.lastSeen, now);
  const inactive = idle !== null && idle >= 12;
  const emailSensitive = a.emailEvidence.filter((e) => SENSITIVE_EMAIL.has(e.type));
  const policySensitive = (p?.data_collected ?? []).filter((d) => SENSITIVE_POLICY.includes(d.type));
  const leakedSensitive = a.breaches.flatMap((b) => b.dataClasses.filter((c) => SENSITIVE_LEAKS.includes(c)).map((c) => ({ b, c })));

  // Reasons, strongest first.
  if (inactive) {
    reasons.push({ text: `You haven't had an email from them in ${Math.floor(idle!)} months.`, evidence: a.lastSeen ? { kind: "email", text: `Last email ${new Date(a.lastSeen).toLocaleDateString("en-AU", { month: "short", year: "numeric" })}` } : null });
  }
  for (const e of emailSensitive) {
    reasons.push({ text: `They have your ${e.type === "dob" ? "date of birth" : e.type === "payment" ? "payment details" : "address"}.`, evidence: { kind: "email", text: e.evidence } });
  }
  for (const b of a.breaches) {
    const leaked = b.dataClasses.slice(0, 4).join(", ").toLowerCase();
    reasons.push({ text: `They had a data breach in ${b.date.slice(0, 4)} that exposed ${leaked}.`, evidence: { kind: "breach", text: `${b.title} breach, ${b.date}` } });
  }
  if (p?.sells_data === "yes" && p.evidence.sells_data) {
    reasons.push({ text: "Their policy says some sharing counts as selling your data.", evidence: { kind: "quote", text: p.evidence.sells_data } });
  }
  if (p?.shares_for_ads === "yes" && p.evidence.shares_for_ads) {
    reasons.push({ text: "They share your data for advertising.", evidence: { kind: "quote", text: p.evidence.shares_for_ads } });
  }
  if (policySensitive.length && !emailSensitive.length) {
    const labels = [...new Set(policySensitive.map((d) => DATA_LABEL[d.type]))].slice(0, 3);
    reasons.push({ text: `Their policy says they may collect your ${labels.join(", ")}.`, evidence: { kind: "quote", text: policySensitive[0].quote } });
  }
  if (p?.retention_after_deletion && p.retention_after_deletion !== "not_stated" && p.evidence.retention_after_deletion) {
    reasons.push({ text: `After you leave: ${p.retention_after_deletion}`, evidence: { kind: "quote", text: p.evidence.retention_after_deletion } });
  }

  // Verdict.
  const breachHitsSensitive = leakedSensitive.length > 0;
  let verdict: Verdict;
  if ((inactive && (emailSensitive.length || policySensitive.length)) || p?.sells_data === "yes" || (breachHitsSensitive && inactive)) {
    verdict = "consider_deleting";
  } else if (p?.shares_for_ads === "yes" || a.breaches.length || (p?.user_controls.length ?? 0) > 0) {
    verdict = "tighten";
  } else if (p) {
    verdict = "low_concern";
  } else {
    verdict = a.breaches.length || emailSensitive.length ? "tighten" : "unknown";
  }

  // Steps: real settings from the policy first, then breach hygiene.
  for (const c of p?.user_controls ?? []) steps.push({ text: c.how, url: c.url, quote: c.quote });
  if (a.breaches.length) {
    steps.push({ text: "If you reused your password here, change it everywhere you used it.", url: null, quote: null });
    steps.push({ text: "Turn on two-factor authentication if they offer it.", url: null, quote: null });
  }
  if (emailSensitive.some((e) => e.type === "payment")) {
    steps.push({ text: "Remove saved cards you no longer need.", url: null, quote: null });
  }

  const deletion: DeletionRoute = !p ? {
    method: "not_stated", text: "We haven't read their privacy policy yet. Look for account deletion in your account settings.",
    url: null, email: null, quote: null,
  } : {
    method: p.deletion_method,
    text: p.deletion_method === "self_serve" ? "You can delete your account yourself in their settings."
      : p.deletion_method === "form" ? "Request deletion through their privacy form or contact page."
      : p.deletion_method === "email" ? "Request deletion by email from your own email app."
      : "Their policy doesn't say how to delete your account." + (p.privacy_contact_email ? " Ask their privacy team by email." : ""),
    url: p.deletion_url,
    email: p.privacy_contact_email,
    quote: p.evidence.deletion_method ?? null,
  };

  const headline = verdict === "consider_deleting" ? "There are good reasons to delete this account."
    : verdict === "tighten" ? "If you keep this account, review the settings below."
    : verdict === "low_concern" ? "Nothing in their policy stands out as a concern."
    : "We need their privacy policy to give advice.";

  return { verdict, headline, reasons, steps, deletion };
}
