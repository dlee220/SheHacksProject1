import type { AccountVM } from "./app-types";
import type { PiiType } from "./detect";
import { adviceFor, type Verdict } from "./advice";

/** "Where your information is": answer-first summary for the Footprint screen. */

export interface InfoLine {
  type: PiiType;
  label: string;                       // "date of birth"
  proven: { name: string; evidence: string }[];   // from the user's own emails
  mayCollect: number;                  // other companies whose policy says they may collect it
}

const LABEL: Partial<Record<PiiType, string>> = { dob: "date of birth", address: "address", payment: "payment details", phone: "phone number" };
const POLICY_TYPE: Partial<Record<PiiType, string>> = { dob: "dob", address: "address", payment: "payment", phone: "phone" };

/** Proven lines (from emails) plus one combined "may collect" line for DOB and address. */
export function whereInfoSummary(accounts: AccountVM[]): { proven: InfoLine[]; mayCollect: { count: number; what: string } | null } {
  const lines = whereInfo(accounts);
  const proven = lines.filter((l) => l.proven.length);
  const provenNames = new Set(proven.flatMap((l) => l.proven.map((p) => p.name)));
  const key = ["dob", "address"];
  const may = accounts.filter((a) => !provenNames.has(a.name) && a.policy?.data_collected.some((d) => key.includes(d.type)));
  const kinds = key.filter((k) => may.some((a) => a.policy!.data_collected.some((d) => d.type === k))).map((k) => LABEL[k as PiiType]!);
  return { proven, mayCollect: may.length ? { count: may.length, what: kinds.join(" or ") } : null };
}

/** Short reason for a list row: skips breaches (shown as a tag) and reads as a phrase. */
export function rowReason(a: AccountVM, now = Date.now()): string {
  const r = adviceFor(a, now).reasons.find((x) => x.evidence?.kind !== "breach")?.text ?? "";
  return r.replace(/^They have /, "Has ").replace(/^They share your data for advertising/, "Shares data for ads")
    .replace(/^Their policy says some sharing counts as selling your data/, "Policy: some sharing counts as selling")
    .replace(/^Their policy says they may collect /, "May collect ").replace(/^You haven't had an email from them in (\d+) months/, "No emails for $1 months")
    .replace(/\.$/, "");
}

export function whereInfo(accounts: AccountVM[]): InfoLine[] {
  const lines: InfoLine[] = [];
  for (const type of ["dob", "address", "payment", "phone"] as PiiType[]) {
    const proven = accounts.flatMap((a) => a.emailEvidence.filter((e) => e.type === type).map((e) => ({ name: a.name, evidence: e.evidence })));
    const provenNames = new Set(proven.map((p) => p.name));
    const mayCollect = accounts.filter((a) => !provenNames.has(a.name) && a.policy?.data_collected.some((d) => d.type === POLICY_TYPE[type])).length;
    if (proven.length || mayCollect) lines.push({ type, label: LABEL[type]!, proven, mayCollect });
  }
  return lines;
}

export type Group = "consider_deleting" | "tighten" | "low_concern" | "not_sure" | "unknown";
export const GROUP_TITLE: Record<Group, string> = {
  consider_deleting: "Consider deleting",
  tighten: "Keep, but tighten settings",
  low_concern: "Low concern",
  not_sure: "Not sure you have an account",
  unknown: "Not enough information yet",
};
export const GROUP_ORDER: Group[] = ["consider_deleting", "tighten", "low_concern", "not_sure", "unknown"];

export function groupFor(a: AccountVM, now = Date.now()): { group: Group; verdict: Verdict; reason: string } {
  const advice = adviceFor(a, now);
  const reason = advice.reasons[0]?.text ?? "";
  if (a.status === "potential") return { group: "not_sure", verdict: advice.verdict, reason: "Only marketing emails found" };
  return { group: advice.verdict as Group, verdict: advice.verdict, reason };
}

/** Radar distance from "you": closer = act sooner. */
export const RADAR_RING: Record<Group, number> = { consider_deleting: 56, tighten: 84, low_concern: 100, not_sure: 104, unknown: 104 };
export const GROUP_COLOUR: Record<Group, string> = {
  consider_deleting: "#b4513f", tighten: "#c98a2e", low_concern: "#3b8a6c", not_sure: "#8aa3b5", unknown: "#8aa3b5",
};
