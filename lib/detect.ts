import { companyDomainFor, companyNameFor, displayNameOf } from "./domains";

export type PiiType = "name" | "address" | "dob" | "phone" | "payment";

export type MessageKind =
  | "signup" | "verify" | "password" | "security" | "receipt"
  | "shipping" | "policy_update" | "birthday" | "marketing" | "other";

export interface MessageMeta {
  id: string;
  from?: string;
  replyTo?: string;
  subject?: string;
  snippet?: string;
  date?: string;          // RFC 2822 or ISO
  listUnsubscribe?: boolean;
  body?: string;          // plain text, only fetched for some messages
}

export interface PiiEvidence { type: PiiType; evidence: string; seenAt: string | null }

export interface AccountSummary {
  domain: string;
  companyName: string;
  status: "confirmed" | "potential";
  signals: MessageKind[];
  emailCount: number;
  firstSeen: string | null;
  lastSeen: string | null;
  pii: PiiEvidence[];
}

/** Kinds that prove an actual account (not just a mailing list). */
const ACCOUNT_KINDS: MessageKind[] = [
  "signup", "verify", "password", "security", "receipt", "shipping", "policy_update", "birthday",
];

/** Kinds worth fetching the full body for (to find addresses, card numbers, etc.). */
export const BODY_WORTHY: MessageKind[] = ["receipt", "shipping", "birthday", "verify", "security"];

const RULES: [MessageKind, RegExp][] = [
  ["birthday", /\bhappy birthday\b|\bbirthday (treat|gift|reward|offer|surprise|discount)|\bit'?s your birthday\b/i],
  ["password", /\b(reset|change|forgot|update)\w* (your )?password\b|\bpassword (reset|changed|updated)\b/i],
  ["security", /\bnew (sign[- ]?in|login|device)\b|\bsigned in (from|on|to)\b|\bunusual (sign[- ]?in|activity)\b|\bsecurity (alert|notice)\b|\btwo[- ]factor\b|\b2fa\b/i],
  ["verify", /\b(verify|confirm) (your )?(e-?mail|account|address|identity)\b|\bactivate your account\b|\bverification code\b|\bone[- ]time (pass)?code\b/i],
  ["signup", /\bwelcome to\b|\bthanks? (you )?for (signing up|joining|registering|creating)\b|\byour (new )?account (has been|is) (created|ready|set up)\b|\bsuccessfully (registered|signed up)\b/i],
  ["shipping", /\b(has |have )?(shipped|been dispatched)\b|\bout for delivery\b|\b(has been |was )delivered\b|\btracking (number|info|details)\b|\bon (its|the) way\b|\bshipping confirmation\b/i],
  ["receipt", /\breceipt\b|\btax invoice\b|\binvoice\b|\border (confirmation|confirmed|#|no\.?|number)\b|\byour order\b|\bpayment (received|confirmation|successful)\b|\bsubscription (renewed|confirmed)\b/i],
  ["policy_update", /\b(updates?|changes?) to (our|the) (terms|privacy)\b|\b(terms of (service|use)|privacy (policy|notice)) (update|change)/i],
];

export function classifyMessage(m: MessageMeta): MessageKind {
  const text = `${m.subject ?? ""}\n${m.snippet ?? ""}`;
  for (const [kind, re] of RULES) if (re.test(text)) return kind;
  return m.listUnsubscribe ? "marketing" : "other";
}

const KIND_LABEL: Record<MessageKind, string> = {
  signup: "Welcome email", verify: "Verification email", password: "Password email",
  security: "Security alert", receipt: "Receipt or order email", shipping: "Shipping notice",
  policy_update: "Terms or privacy update", birthday: "Birthday email",
  marketing: "Marketing email", other: "Email",
};

function label(kind: MessageKind, date: string | null) {
  if (!date) return KIND_LABEL[kind];
  const d = new Date(date);
  if (isNaN(d.getTime())) return KIND_LABEL[kind];
  return `${KIND_LABEL[kind]}, ${d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}`;
}

// Address: only trust explicit "your address" contexts. A raw street-address regex would
// match every company's own postal address in marketing footers.
const ADDRESS_RE = /\b(shipping|delivery|billing|postal|home) address\b|\b(deliver(ed|ing)?|ship(ped|ping)?) to\b/i;
const DOB_RE = /\b(date of birth|DOB|born on|verify your age|age verification)\b/i;
const PHONE_RE = /\b(phone|mobile)( number)? (verified|verification|confirmed|ending in)\b|\bsent (a code|an sms|a text) to\b|\bending in \d{2,4}\b[^.]{0,30}\b(phone|mobile)\b/i;
const CARD_RE = /\b(card|visa|mastercard|amex|debit|credit)\b[^.\n]{0,20}\b(ending( in)?|ends in)\s*\d{4}\b|(?:[•*xX]{4}[\s-]?){1,3}\d{4}\b/i;

export function detectPii(
  m: MessageMeta, kind: MessageKind, firstName: string | null,
): PiiEvidence[] {
  const text = `${m.subject ?? ""}\n${m.snippet ?? ""}\n${m.body ?? ""}`;
  const at = m.date ?? null;
  const out: PiiEvidence[] = [];
  const add = (type: PiiType) => out.push({ type, evidence: label(kind, at), seenAt: at });

  if (kind === "birthday" || DOB_RE.test(text)) add("dob");
  if (kind === "shipping" || ADDRESS_RE.test(text)) add("address");
  if (PHONE_RE.test(text)) add("phone");
  if (CARD_RE.test(text)) add("payment");
  if (firstName && firstName.length >= 2) {
    const greet = new RegExp(`\\b(hi|hello|hey|dear|thanks|welcome),?\\s+${escapeRe(firstName)}\\b`, "i");
    if (greet.test(text)) add("name");
  }
  return out;
}

function escapeRe(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function iso(date?: string): string | null {
  if (!date) return null;
  const d = new Date(date);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Turn a pile of messages into one summary per company. */
export function summariseAccounts(
  messages: MessageMeta[],
  opts: { firstName: string | null; ownDomains: Set<string> },
): AccountSummary[] {
  const byDomain = new Map<string, AccountSummary & { _names: Map<string, number> }>();

  for (const m of messages) {
    const domain = companyDomainFor(m.from, m.replyTo, opts.ownDomains);
    if (!domain) continue;
    const kind = classifyMessage(m);
    const when = iso(m.date);

    let acc = byDomain.get(domain);
    if (!acc) {
      acc = {
        domain, companyName: domain, status: "potential", signals: [], emailCount: 0,
        firstSeen: null, lastSeen: null, pii: [], _names: new Map(),
      };
      byDomain.set(domain, acc);
    }
    acc.emailCount++;
    if (when && (!acc.firstSeen || when < acc.firstSeen)) acc.firstSeen = when;
    if (when && (!acc.lastSeen || when > acc.lastSeen)) acc.lastSeen = when;
    if (!acc.signals.includes(kind)) acc.signals.push(kind);
    if (ACCOUNT_KINDS.includes(kind)) acc.status = "confirmed";

    const dn = displayNameOf(m.from);
    if (dn) acc._names.set(dn, (acc._names.get(dn) ?? 0) + 1);

    for (const p of detectPii({ ...m, date: when ?? undefined }, kind, opts.firstName)) {
      // keep the most recent evidence per PII type
      const existing = acc.pii.find((x) => x.type === p.type);
      if (!existing) acc.pii.push(p);
      else if (p.seenAt && (!existing.seenAt || p.seenAt > existing.seenAt)) Object.assign(existing, p);
    }
  }

  return [...byDomain.values()].map(({ _names, ...acc }) => {
    const topName = [..._names.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { ...acc, companyName: companyNameFor(acc.domain, topName) };
  });
}
