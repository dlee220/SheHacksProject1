import type { AccountVM } from "./app-types";

/**
 * Deletion tracking: Planned → Request sent → Waiting (follow up after 30 days) → Confirmed.
 * Stored in deletion_requests (one row per account). Nothing here contacts a company:
 * requests are sent by the user themselves (hard rule 7).
 */

export const FOLLOW_UP_DAYS = 30; // Australian Privacy Principles: respond within a reasonable period, usually 30 days

export type DeletionStage = "none" | "planned" | "waiting" | "overdue" | "confirmed" | "no_response";

export interface DeletionInfo {
  status: "not_started" | "requested" | "confirmed_deleted" | "no_response";
  sentAt: string | null;
  followUpAt: string | null;
}

export function deletionStage(a: Pick<AccountVM, "decision" | "deletion">, now = Date.now()): DeletionStage {
  const d = a.deletion;
  if (d?.status === "confirmed_deleted") return "confirmed";
  if (d?.status === "no_response") return "no_response";
  if (d?.status === "requested") {
    return d.followUpAt && new Date(d.followUpAt).getTime() <= now ? "overdue" : "waiting";
  }
  return a.decision === "delete" ? "planned" : "none";
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "";

/** Short status for list rows, e.g. "Requested 3 Dec · follow up 2 Jan". */
export function deletionLabel(a: Pick<AccountVM, "decision" | "deletion">, now = Date.now()): { text: string; tag: string | null; tone: "" | "green" | "amber" | "red" } | null {
  const s = deletionStage(a, now);
  const d = a.deletion;
  switch (s) {
    case "planned": return { text: "Planned, not requested yet", tag: "Not started", tone: "" };
    case "waiting": return { text: `Requested ${fmt(d!.sentAt)}`, tag: `Follow up ${fmt(d!.followUpAt)}`, tone: "amber" };
    case "overdue": return { text: `Requested ${fmt(d!.sentAt)}`, tag: "Follow up now", tone: "red" };
    case "confirmed": return { text: "Deleted", tag: "Confirmed deleted", tone: "green" };
    case "no_response": return { text: `No response since ${fmt(d!.sentAt)}`, tag: "No response", tone: "red" };
    default: return null;
  }
}

export interface DeletionSummary { total: number; planned: number; requested: number; confirmed: number; noResponse: number }

/** Progress across all accounts the user plans to delete (or has started deleting). */
export function deletionSummary(accounts: Pick<AccountVM, "decision" | "deletion">[], now = Date.now()): DeletionSummary {
  const s: DeletionSummary = { total: 0, planned: 0, requested: 0, confirmed: 0, noResponse: 0 };
  for (const a of accounts) {
    const st = deletionStage(a, now);
    if (st === "none") continue;
    s.total++;
    if (st === "planned") s.planned++;
    else if (st === "waiting" || st === "overdue") s.requested++;
    else if (st === "confirmed") s.confirmed++;
    else if (st === "no_response") s.noResponse++;
  }
  return s;
}

/** Bar fill: a sent request counts as half-way, a confirmation as done. */
export function deletionProgress(s: DeletionSummary): number {
  if (!s.total) return 0;
  return Math.round(((s.confirmed + 0.5 * (s.requested + s.noResponse)) / s.total) * 100);
}

/** Pre-filled emails the user sends from their own mail app (hard rule 7). */
export function deletionMailto(company: string, to: string): string {
  const subject = `Request to delete my ${company} account`;
  const body = `Hello,\n\nPlease delete my ${company} account and the personal information you hold about me, and stop sharing it with third parties. Please confirm in writing when this is done.\n\nThe email address on my account is: [your account email]\n\nThank you.`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function followUpMailto(company: string, to: string, sentAt: string | null): string {
  const when = sentAt ? new Date(sentAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" }) : "recently";
  const subject = `Follow-up: request to delete my ${company} account`;
  const body = `Hello,\n\nOn ${when} I asked you to delete my ${company} account and the personal information you hold about me. I haven't received a confirmation yet.\n\nUnder the Australian Privacy Principles, organisations should respond to requests like this within a reasonable time, usually 30 days. Please confirm when my account and information have been deleted.\n\nThe email address on my account is: [your account email]\n\nThank you.`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
