import type { PiiType } from "./detect";

export interface PolicyAnalysis {
  data_collected?: string[];
  sells_data?: "yes" | "no" | "not_stated";
  shares_for_ads?: "yes" | "no" | "not_stated";
  deletion_method?: "self_serve" | "email" | "form" | "not_stated";
  data_stored_overseas?: "yes" | "no" | "not_stated";
}

export interface RiskInput {
  pii: PiiType[];
  policy?: PolicyAnalysis | null;
  breaches?: { dataClasses: string[] }[];
}

const PII_WEIGHT: Record<PiiType, number> = { dob: 30, address: 25, payment: 20, phone: 15, name: 5 };
const SENSITIVE_LEAKS = ["Dates of birth", "Physical addresses", "Phone numbers", "Partial credit card data", "Credit cards", "Passwords"];

export function scoreRisk({ pii, policy, breaches }: RiskInput) {
  const reasons: string[] = [];
  let score = 0;

  for (const t of new Set(pii)) score += PII_WEIGHT[t];

  if (policy?.sells_data === "yes") { score += 20; reasons.push("Says it sells personal data"); }
  if (policy?.shares_for_ads === "yes") { score += 10; reasons.push("Shares data for advertising"); }
  if (policy?.deletion_method && policy.deletion_method !== "self_serve") {
    score += 5; reasons.push("No self-serve account deletion");
  }
  if (policy?.data_stored_overseas === "yes") { score += 5; reasons.push("Stores data overseas"); }

  for (const b of breaches ?? []) {
    score += 15;
    const leaked = b.dataClasses.filter((c) => SENSITIVE_LEAKS.includes(c));
    if (leaked.length) { score += 10; reasons.push(`Breach exposed: ${leaked.join(", ").toLowerCase()}`); }
    else reasons.push("Has had a data breach");
  }

  score = Math.min(100, score);
  const level = score >= 50 ? "high" : score >= 25 ? "medium" : "low";
  return { score, level: level as "low" | "medium" | "high", reasons };
}
