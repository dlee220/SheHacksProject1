import type { PiiType } from "./detect";
import type { PolicyAnalysis } from "./policy/types";
import type { Category } from "./categories";

/** A public breach of a company the user has an account with (HIBP catalogue). */
export interface BreachVM {
  name: string;          // HIBP breach name, stable id
  title: string;
  date: string;          // YYYY-MM-DD
  dataClasses: string[];
}

/** Everything the screens need about one account, shaped from the database. */
export interface AccountVM {
  id: string;
  domain: string;
  name: string;
  status: "confirmed" | "potential";
  userConfirmed: boolean;
  category: Category;
  tile: { label: string; colour: string };
  risk: { score: number; level: "low" | "medium" | "high" };
  monitored: boolean;
  decision: "keep" | "later" | "delete";
  emailCount: number;
  firstSeen: string | null;
  lastSeen: string | null;
  signals: string[];
  /** Personal info proven by the user's own emails (label like "Shipping notice, 8 Mar 2025"). */
  emailEvidence: { type: PiiType; evidence: string; seenAt: string | null }[];
  policy: PolicyAnalysis | null;      // status "ok" only
  policyStatus: PolicyAnalysis["status"] | null;
  policyCheckedAt: string | null;
  breaches: BreachVM[];
  deletion: import("./deletion").DeletionInfo | null;
}

export interface MailboxVM {
  id: string;
  email: string;
  verifiedVia: string | null;
  verified: boolean;
  scanEnabled: boolean;
  lastScanAt: string | null;
}
