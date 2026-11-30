import type { AccountVM } from "./app-types";

/**
 * Radar alerts, computed from real data (nothing simulated):
 *  - Breaches: public breaches of companies you have accounts with (HIBP catalogue).
 *  - Policy changes: a re-analysed policy whose text changed.
 *  - Recommended reviews: things in a policy you can act on (ad sharing, selling).
 * A company breach does not mean your own data was exposed; the copy says so.
 */

export type AlertType = "Breaches" | "Policy changes" | "Recommended reviews";
export type Priority = "Urgent" | "Important" | "Worth reviewing";

export interface AlertVM {
  key: string;                 // stable id, stored in alert_reviews when reviewed
  accountId: string;
  company: string;
  type: AlertType;
  priority: Priority;
  title: string;
  desc: string;
  impact: string;
  check: string;
  steps: string[];
  date: string | null;
  quote: string | null;        // policy evidence, when the alert comes from a policy
  source: string;              // where this came from, shown on screen
}

export const ALERT_TYPES: AlertType[] = ["Breaches", "Policy changes", "Recommended reviews"];
const KEY_RE = /^[a-z]+:[a-z0-9.:_-]{1,280}$/i;
export const isAlertKey = (k: unknown): k is string => typeof k === "string" && KEY_RE.test(k);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(0, 80);

export function alertsFor(accounts: AccountVM[], now = Date.now()): AlertVM[] {
  const out: AlertVM[] = [];
  for (const a of accounts) {
    for (const b of a.breaches) {
      const ageYears = (now - new Date(b.date).getTime()) / (365.25 * 86_400_000);
      out.push({
        key: `breach:${a.domain}:${slug(b.name)}`,
        accountId: a.id, company: a.name, type: "Breaches",
        priority: ageYears <= 2 ? "Urgent" : "Important",
        title: "Data breach",
        desc: `${b.title} had a data breach on ${new Date(b.date).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })} that exposed ${b.dataClasses.join(", ").toLowerCase()}.`,
        impact: "If you had an account then, these details may be in the hands of scammers. Expect targeted phishing.",
        check: "A company breach doesn't mean your own data was exposed. Check your email address independently.",
        steps: ["Change your password if you reused it elsewhere", "Turn on two-factor authentication", "Be wary of emails or texts that mention this company"],
        date: b.date, quote: null, source: "Have I Been Pwned public breach list",
      });
    }
    const p = a.policy;
    if (!p) continue;
    if (p.policy_changed_at) {
      out.push({
        key: `policy:${a.domain}:${p.policy_changed_at.slice(0, 10)}`,
        accountId: a.id, company: a.name, type: "Policy changes", priority: "Important",
        title: "Privacy policy updated",
        desc: `${a.name} changed its privacy policy. We've re-read it.`,
        impact: "What they collect or share may have changed.",
        check: "Open their policy summary to see the current answers and quotes.",
        steps: ["Review the updated policy summary", "Check your privacy settings with them"],
        date: p.policy_changed_at, quote: null, source: "Optaway policy check",
      });
    }
    if (p.sells_data === "yes" && p.evidence.sells_data) {
      out.push({
        key: `review:${a.domain}:sells`,
        accountId: a.id, company: a.name, type: "Recommended reviews", priority: "Important",
        title: "May sell your data",
        desc: `${a.name}'s policy says some sharing counts as selling your data.`,
        impact: "Your information may be passed to other companies.",
        check: "Read the quote below, then look for a 'do not sell or share' option in your settings.",
        steps: p.user_controls.filter((c) => c.control === "data_sharing").map((c) => c.how).concat(["Consider whether you still need this account"]).slice(0, 3),
        date: p.policy_last_updated, quote: p.evidence.sells_data, source: `${a.name} privacy policy`,
      });
    }
    const adControl = p.user_controls.find((c) => c.control === "ad_personalisation" || c.control === "data_sharing");
    if (p.shares_for_ads === "yes" && adControl && p.evidence.shares_for_ads) {
      out.push({
        key: `review:${a.domain}:ads`,
        accountId: a.id, company: a.name, type: "Recommended reviews", priority: "Worth reviewing",
        title: "You can limit ad tracking",
        desc: `${a.name} shares your data for advertising, and its policy offers a way to limit it.`,
        impact: "Your activity is used to target ads at you.",
        check: adControl.how,
        steps: [adControl.how],
        date: p.policy_last_updated, quote: p.evidence.shares_for_ads, source: `${a.name} privacy policy`,
      });
    }
  }
  const rank: Record<Priority, number> = { Urgent: 0, Important: 1, "Worth reviewing": 2 };
  return out.sort((x, y) => rank[x.priority] - rank[y.priority] || (y.date ?? "").localeCompare(x.date ?? ""));
}
