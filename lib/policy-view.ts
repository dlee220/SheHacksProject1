import type { DataType, PolicyAnalysis } from "./policy/types";

/**
 * Turn a stored policy analysis into the plain-language points on the "Clarity, not fine
 * print" screen. Rules (policy-analysis skill): every claim carries its exact quote, and
 * "not_stated" is never presented as "no".
 */

export interface PolicyControl { how: string; url: string | null; quote: string }
export interface PolicyPoint {
  key: string;
  title: string;
  summary: string;               // one line under the title
  meaning: string;               // "What this means for you"
  quotes: string[];              // "Why we think this": exact policy quotes (may be empty for not_stated)
  actions: PolicyControl[];      // "What you can do": settings the policy offers
  tone: "neutral" | "caution" | "good";
}

export const DATA_LABEL: Record<DataType, string> = {
  name: "name", email: "email address", phone: "phone number", address: "address",
  dob: "date of birth", payment: "payment details", government_id: "ID documents",
  location: "location", contacts: "contacts", biometrics: "biometric data (e.g. face scans)",
  health: "health or sensitive information", financial: "credit or financial records",
  device_identifiers: "device identifiers", browsing_activity: "browsing activity",
  purchase_history: "purchase history", photos_media: "photos and media", messages: "messages",
  other: "other details",
};

const SENSITIVE: DataType[] = ["dob", "address", "payment", "phone", "government_id", "biometrics", "health", "financial", "location"];

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function policyPoints(p: PolicyAnalysis): PolicyPoint[] {
  const controls = (types: string[]) =>
    p.user_controls.filter((c) => types.includes(c.control)).map(({ how, url, quote }) => ({ how, url, quote }));
  const points: PolicyPoint[] = [];

  // 1. What they collect
  const sensitive = p.data_collected.filter((d) => SENSITIVE.includes(d.type));
  const shown = (sensitive.length ? sensitive : p.data_collected).slice(0, 5);
  points.push({
    key: "collect",
    title: "Information they collect",
    summary: p.data_collected.length
      ? `Their policy lists ${p.data_collected.length} kinds of information.`
      : "Their policy doesn't list what it collects.",
    meaning: p.data_collected.length
      ? `They may hold your ${list(shown.map((d) => DATA_LABEL[d.type]))}${p.data_collected.length > shown.length ? ", among other things" : ""}.`
      : "We couldn't find a list of collected information in their policy.",
    quotes: [...new Set(shown.map((d) => d.quote))].slice(0, 3),
    actions: [],
    tone: sensitive.length ? "caution" : "neutral",
  });

  // 2. Advertising
  points.push({
    key: "ads",
    title: "Advertising and tracking",
    summary: p.shares_for_ads === "yes" ? "Shares your data for advertising."
      : p.shares_for_ads === "no" ? "Says it doesn't share your data for advertising."
      : "Their policy doesn't say whether your data is used for advertising.",
    meaning: p.shares_for_ads === "yes"
      ? "Your activity can be used to target ads at you, on their service and elsewhere."
      : p.shares_for_ads === "no" ? "Their policy says your data isn't shared for advertising."
      : "Not stated isn't the same as no. Check your ad settings with them.",
    quotes: p.evidence.shares_for_ads ? [p.evidence.shares_for_ads] : [],
    actions: controls(["ad_personalisation", "data_sharing"]),
    tone: p.shares_for_ads === "yes" ? "caution" : p.shares_for_ads === "no" ? "good" : "neutral",
  });

  // 3. Selling
  points.push({
    key: "sell",
    title: "Selling your data",
    summary: p.sells_data === "yes" ? "Says some sharing counts as selling your data."
      : p.sells_data === "no" ? "Says it doesn't sell your personal information."
      : "Their policy doesn't say whether it sells your data.",
    meaning: p.sells_data === "yes"
      ? "Some of your information may be passed on in ways the law treats as a sale. Read the quote for the exact wording."
      : p.sells_data === "no" ? "They state they don't sell your information."
      : "Not stated isn't the same as no.",
    quotes: p.evidence.sells_data ? [p.evidence.sells_data] : [],
    actions: controls(["data_sharing"]),
    tone: p.sells_data === "yes" ? "caution" : p.sells_data === "no" ? "good" : "neutral",
  });

  // 4. Overseas
  points.push({
    key: "overseas",
    title: "Where your data goes",
    summary: p.data_stored_overseas === "yes"
      ? (p.overseas_countries.length ? `May be sent overseas, including to ${list(p.overseas_countries.slice(0, 3))}.` : "May be sent overseas.")
      : p.data_stored_overseas === "no" ? "Says your data stays in your country."
      : "Their policy doesn't say whether data goes overseas.",
    meaning: p.data_stored_overseas === "yes"
      ? "Other countries' privacy laws may protect you less than Australia's."
      : "We couldn't find this in their policy.",
    quotes: p.evidence.data_stored_overseas ? [p.evidence.data_stored_overseas] : [],
    actions: [],
    tone: p.data_stored_overseas === "yes" ? "caution" : "neutral",
  });

  // 5. After you leave
  points.push({
    key: "retention",
    title: "After you delete your account",
    summary: p.retention_after_deletion === "not_stated" ? "Their policy doesn't say how long they keep your data." : p.retention_after_deletion,
    meaning: p.retention_after_deletion === "not_stated"
      ? "Ask them directly how long they keep your information after you leave."
      : "Deleting your account may not remove every record straight away.",
    quotes: p.evidence.retention_after_deletion ? [p.evidence.retention_after_deletion] : [],
    actions: [],
    tone: "neutral",
  });

  // 6. Deleting
  const how = p.deletion_method === "self_serve" ? "You can delete your account yourself."
    : p.deletion_method === "form" ? "You request deletion through a form."
    : p.deletion_method === "email" ? `You request deletion by email${p.privacy_contact_email ? ` (${p.privacy_contact_email})` : ""}.`
    : "Their policy doesn't say how to delete your account.";
  points.push({
    key: "delete",
    title: "Deleting your account",
    summary: how,
    meaning: p.deletion_method === "not_stated"
      ? (p.privacy_contact_email ? `Contact their privacy team at ${p.privacy_contact_email} to ask.` : "Look for deletion in your account settings, or contact them.")
      : "See the guidance page for the steps.",
    quotes: p.evidence.deletion_method ? [p.evidence.deletion_method] : [],
    actions: [],
    tone: p.deletion_method === "not_stated" ? "caution" : "neutral",
  });

  return points;
}

export function formatDateAU(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}
