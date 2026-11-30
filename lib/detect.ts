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

// Order matters: the first match wins.
const RULES: [MessageKind, RegExp][] = [
  // A welcome to a newsletter or mailing list is a subscription, not an account.
  ["marketing", /\b(welcome to|thanks? for subscribing to|you'?re subscribed to|subscribed to) (the |our )?[\w'’ &.-]{0,30}(newsletter|mailing list|emails|digest)\b/i],
  ["birthday", /\bhappy birthday\b|\bbirthday (treat|gift|reward|offer|surprise|discount|voucher)|\bit'?s your birthday\b/i],
  ["password", /\b(reset|change|forgot|update)\w* (your )?([\w'’]+ )?password\b|\bpassword (reset|changed|updated)\b/i],
  ["security", /\bnew (sign[- ]?in|login|device)\b|\b(new )?(device )?log[- ]?in (from|on|to|detected)\b|\bsigned in (from|on|to)\b|\bunusual (sign[- ]?in|activity)\b|\bsecurity (alert|notice)\b|\btwo[- ]factor\b|\b2fa\b/i],
  ["verify", new RegExp([
    String.raw`\b(verify|confirm) (your )?([\w'’]+ ){0,2}(e-?mail|account|address|identity|registration|sign[- ]?up|age)\b`,
    String.raw`\bactivate your (\w+ )?account\b`,
    String.raw`\b\d{4,8} is your\b[^.\n]{0,40}\bcode\b`,                    // "123456 is your Instagram code"
    String.raw`\b(verification|confirmation|security|login|sign[- ]?in|one[- ]time) (pass)?code\b`,
    String.raw`\byour (\w+ )?(sign[- ]?in|log[- ]?in|magic) link\b`,
  ].join("|"), "i")],
  ["signup", /\bwelcome to\b|\bwelcome aboard\b|\bthanks? (you )?for (signing up|joining|registering|creating)\b|\byour (new )?(\w+ )?account (has been|is) (created|ready|set up)\b|\bsuccessfully (registered|signed up)\b|\bfinish (setting up|creating) your\b|\bcomplete your (registration|sign[- ]?up|profile)\b/i],
  // Strict: needs "your order/parcel/..." so marketing like "Summer is on its way" doesn't match.
  ["shipping", /\byour (\w+ )?(order|parcel|package|item|delivery|sim|card)s?( from [\w'’&. -]{1,30}?)? (has |have |is |are )?(been )?(shipped|dispatched|delivered|on (its|the|their) way|out for delivery)\b|\bhas been (shipped|dispatched)\b|\bout for delivery\b|\btracking (number|info|details)\b|\bshipping confirmation\b|\bready (for|to) (pick[- ]?up|collect(ion)?)\b/i],
  ["receipt", new RegExp([
    String.raw`\breceipt\b|\btax invoice\b|\binvoice\b`,
    String.raw`\border (confirmation|confirmed|#|no\.?|number)`,
    String.raw`\byour (\w+ )?order (#|no\.?|number|confirmation|is confirmed|has been (placed|received|confirmed)|from|with|of)\b`,
    String.raw`\bthanks? (you )?for (your (order|purchase)|ordering|shopping with us)\b`,
    String.raw`\bpayment (received|confirmation|confirmed|successful)\b|\bsubscription (renewed|confirmed)\b`,
    String.raw`\byour (\w+ )?bill (is ready|is available|for)\b|\byour (\w+ ){0,2}statement (is )?(ready|available)\b`,
    String.raw`\b(booking|reservation) (is )?(confirmed|confirmation)\b`,
  ].join("|"), "i")],
  ["policy_update", /\b(updates?|changes?) to (our|the) (terms|privacy)\b|\b(terms of (service|use)|privacy (policy|notice)) (update|change)|\bupdat(e|ed|ing) (to )?our (terms|privacy)/i],
];

export function classifyMessage(m: MessageMeta): MessageKind {
  const text = `${m.subject ?? ""}\n${m.snippet ?? ""}`;
  for (const [kind, re] of RULES) if (re.test(text)) return kind;
  return m.listUnsubscribe ? "marketing" : "other";
}

export const KIND_LABEL: Record<MessageKind, string> = {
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
    // "Hi Jane", "Thanks for ordering, Jane", "Happy birthday, Jane!"
    const n = escapeRe(firstName);
    const greet = new RegExp(`\\b(hi|hello|hey|dear|thanks|welcome),?\\s+${n}\\b|,\\s+${n}\\s*([!.,?]|$)`, "im");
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
  /** ownDomains: domains never shown as companies (the user's own domains, the mailbox provider). */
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
