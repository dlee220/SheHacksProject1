/**
 * Offline test of the detection engine with fake emails. No Google or Supabase needed.
 * Run: npm run test:detect
 */
import { summariseAccounts, type MessageMeta } from "../lib/detect";
import { breachesForDomains, type Breach } from "../lib/hibp";
import { scoreRisk } from "../lib/risk";

const msgs: MessageMeta[] = [
  { id: "1", from: "Uber <noreply@uber.com>", subject: "Welcome to Uber", snippet: "Hi Alex, thanks for signing up", date: "Mon, 3 Feb 2025 10:00:00 +1100" },
  { id: "2", from: "Uber Eats <uber@uber.com>", subject: "Your order has been delivered", snippet: "Delivered to your delivery address in Carlton", date: "Sat, 8 Mar 2025 19:20:00 +1100" },
  { id: "3", from: "Kmart <hello@e.kmart.com.au>", subject: "Your order has shipped", snippet: "Tracking number 123. Shipping address: 1 Example St", date: "2025-06-01T09:00:00Z", body: "Paid with Visa ending in 4242" },
  { id: "4", from: "Sephora <beauty@sephora.com.au>", subject: "Happy birthday, Alex! A gift for you", snippet: "Celebrate with a birthday treat", date: "2025-09-14T00:00:00Z", listUnsubscribe: true },
  { id: "5", from: "The Iconic <news@theiconic.com.au>", subject: "New season arrivals", snippet: "Shop the latest", date: "2025-10-01T00:00:00Z", listUnsubscribe: true },
  { id: "6", from: "Canva via SendGrid <bounces@sendgrid.net>", replyTo: "Canva <support@canva.com>", subject: "Verify your email", snippet: "Confirm your email to get started", date: "2024-02-10T00:00:00Z" },
  { id: "7", from: "Mum <mum@gmail.com>", subject: "Dinner Sunday?", snippet: "Hi love", date: "2025-10-02T00:00:00Z" },
  { id: "8", from: "Linktree <security@linktr.ee>", subject: "New sign-in from Chrome on Mac", snippet: "We sent a code to your mobile ending in 42", date: "2025-04-04T00:00:00Z" },
  { id: "9", from: "Alex at alexsmith.dev <me@alexsmith.dev>", subject: "note to self", date: "2025-01-01T00:00:00Z" },
];

const accounts = summariseAccounts(msgs, { firstName: "Alex", ownDomains: new Set(["alexsmith.dev"]) });

const fakeBreaches = [
  { Name: "Canva", Title: "Canva", Domain: "canva.com", BreachDate: "2019-05-24", AddedDate: "", PwnCount: 1, DataClasses: ["Email addresses", "Names", "Passwords", "Physical addresses"], IsVerified: true, IsSensitive: false, IsSpamList: false, IsFabricated: false },
] as Breach[];
const breachMap = breachesForDomains(fakeBreaches, accounts.map((a) => a.domain));

for (const a of accounts.sort((x, y) => x.domain.localeCompare(y.domain))) {
  const risk = scoreRisk({
    pii: a.pii.map((p) => p.type),
    breaches: (breachMap.get(a.domain) ?? []).map((b) => ({ dataClasses: b.DataClasses })),
  });
  console.log(
    `${a.companyName.padEnd(16)} ${a.domain.padEnd(20)} ${a.status.padEnd(10)} risk ${String(risk.score).padStart(3)} ${risk.level.padEnd(6)}`,
    `| PII: ${a.pii.map((p) => p.type).join(", ") || "none"}`,
    `| signals: ${a.signals.join(", ")}`,
    risk.reasons.length ? `| ${risk.reasons.join("; ")}` : "",
  );
}

// Assertions
const by = (d: string) => accounts.find((a) => a.domain === d)!;
const check = (ok: boolean, msg: string) => { if (!ok) { console.error("FAIL:", msg); process.exitCode = 1; } else console.log("pass:", msg); };
console.log();
check(by("uber.com").status === "confirmed", "Uber confirmed from welcome email");
check(by("uber.com").pii.some((p) => p.type === "address"), "Uber holds address (delivery)");
check(by("uber.com").pii.some((p) => p.type === "name"), "Uber greets by name");
check(by("kmart.com.au").pii.some((p) => p.type === "payment"), "Kmart card found in body");
check(by("sephora.com.au").pii.some((p) => p.type === "dob"), "Sephora birthday email means DOB");
check(by("theiconic.com.au").status === "potential", "Marketing-only sender is potential");
check(by("canva.com")?.status === "confirmed", "SendGrid email attributed to Canva via Reply-To");
check(by("linktr.ee").pii.some((p) => p.type === "phone"), "Linktree holds phone");
check(!accounts.some((a) => a.domain === "gmail.com"), "Personal senders ignored");
check(!accounts.some((a) => a.domain === "alexsmith.dev"), "User's own domain ignored");
check(!accounts.some((a) => a.domain === "sendgrid.net"), "ESP domain never shown as a company");

// ── Realistic sample emails (scripts/fixtures/emails.ts) ──────────────────────
import { CASES } from "./fixtures/emails";

console.log("\nSample emails:");
const gmailIgnore = new Set(["google.com"]); // what the scan passes for a Gmail mailbox
let passed = 0;
for (const c of CASES) {
  const found = summariseAccounts(c.msgs.map((m, i) => ({ id: `${i}`, ...m })), { firstName: "Jane", ownDomains: gmailIgnore });
  const e = c.expect;
  const problems: string[] = [];
  if (e.domain === null) {
    if (found.length) problems.push(`expected nothing, got ${found.map((a) => a.domain).join(", ")}`);
  } else {
    const a = found.find((x) => x.domain === e.domain);
    if (!a) problems.push(`expected ${e.domain}, got ${found.map((x) => x.domain).join(", ") || "nothing"}`);
    else {
      if (e.status && a.status !== e.status) problems.push(`status ${a.status}, expected ${e.status} (signals: ${a.signals.join(", ")})`);
      if (e.companyName && a.companyName !== e.companyName) problems.push(`name "${a.companyName}", expected "${e.companyName}"`);
      for (const t of e.pii ?? []) if (!a.pii.some((p) => p.type === t)) problems.push(`missing ${t}`);
      for (const t of e.noPii ?? []) if (a.pii.some((p) => p.type === t)) problems.push(`unexpected ${t}`);
    }
  }
  if (problems.length) { console.error(`FAIL: ${c.name}: ${problems.join("; ")}`); process.exitCode = 1; }
  else passed++;
}
console.log(`${passed}/${CASES.length} sample emails detected correctly`);
