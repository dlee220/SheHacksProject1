/**
 * Offline tests for the policy pipeline's logic (no network, no Claude API).
 * The policy text below is INVENTED for testing; it is not any real company's policy.
 * Run: npm run test:policy
 */
import { chunkText, contentHash, quoteFound, robotsAllows, wordCount } from "../lib/policy/text";
import { extractPolicyText, looksLikePrivacyPolicy, privacyLinks } from "../lib/policy/extract";
import { isPublicHost, safeUrl } from "../lib/policy/fetch";
import { mergeChunks, validateChunk } from "../lib/policy/merge";
import { isDue } from "../lib/policy";
import { policyPiiTypes, type ChunkAnalysis } from "../lib/policy/types";
import { scoreRisk } from "../lib/risk";

let failed = 0;
const check = (ok: boolean, msg: string) => { if (ok) console.log("pass:", msg); else { console.error("FAIL:", msg); failed++; } };

// ── Invented sample policy ─────────────────────────────────────────────────
const POLICY = `## Privacy Policy
Last updated: 1 March 2025

## What we collect
We collect your name, email address and delivery address when you place an order. If you join our rewards club we also collect your date of birth.

## How we use and share it
We do not sell your personal information. We share information with advertising partners to show you relevant ads on other websites.
Our service providers in the United States and the Philippines may store or process your information.

## Your choices
You can turn off personalised ads in Settings > Privacy at example-shop.com.au/settings/privacy. You can unsubscribe from marketing emails at any time.

## Deleting your account
You can delete your account yourself in Settings > Account > Close account. We may retain records for up to 7 years after your account is closed for tax reasons.
Contact our privacy officer at privacy@example-shop.com.au. We handle personal information in accordance with the Privacy Act 1988 (Cth).`;

// ── Quote matching ─────────────────────────────────────────────────────────
check(quoteFound("We do not sell your personal information.", POLICY), "exact quote found");
check(quoteFound("we  DO not sell your\npersonal information", POLICY), "quote found ignoring case and whitespace");
check(quoteFound("We share information with advertising partners", POLICY.replace("We share", "We share")), "quote found");
check(!quoteFound("We never share information with anyone", POLICY), "invented quote rejected");
check(!quoteFound("We do not sell ... information", POLICY), "quote with ellipsis rejected");
check(!quoteFound("We", POLICY), "too-short quote rejected");
check(quoteFound("customer’s data", "the customer's data is safe"), "curly vs straight apostrophe matches");

// ── Chunking ───────────────────────────────────────────────────────────────
const long = Array.from({ length: 12 }, (_, i) => `## Section ${i}\n` + "This sentence has exactly eight words in it. ".repeat(100)).join("\n");
const chunks = chunkText(long, 3500, 4500);
check(chunks.length >= 3 && chunks.every((c) => wordCount(c) <= 4500), `long text splits into ${chunks.length} chunks under the cap`);
check(chunks.join(" ").includes("## Section 11"), "no text lost when chunking");
check(chunkText(POLICY).length === 1, "short policy is one chunk");
check(contentHash("a  b\n\n\n c") === contentHash("a b\n\nc"), "hash ignores whitespace-only changes");

// ── robots.txt ─────────────────────────────────────────────────────────────
const robots = `User-agent: *\nDisallow: /account\nAllow: /account/privacy\n\nUser-agent: BadBot\nDisallow: /`;
check(robotsAllows(robots, "/privacy", "Optaway-PolicyChecker"), "robots: allowed path");
check(!robotsAllows(robots, "/account/settings", "Optaway-PolicyChecker"), "robots: disallowed path");
check(robotsAllows(robots, "/account/privacy", "Optaway-PolicyChecker"), "robots: longer Allow beats Disallow");
check(!robotsAllows(robots, "/privacy", "BadBot/1.0"), "robots: agent-specific group applies");
check(robotsAllows("", "/anything", "x"), "robots: empty file allows");

// ── Only public https URLs are fetched ─────────────────────────────────────
check(isPublicHost("www.example.com.au"), "public host allowed");
for (const h of ["localhost", "127.0.0.1", "169.254.169.254", "intranet", "printer.local", "[::1]", "db.internal"]) {
  check(!isPublicHost(h), `blocked host: ${h}`);
}
check(safeUrl("http://example.com/privacy") === null, "plain http rejected");
check(safeUrl("https://example.com:8443/privacy") === null, "non-default port rejected");
check(safeUrl("/privacy", "https://example.com/")?.toString() === "https://example.com/privacy", "relative link resolved");

// ── HTML extraction ────────────────────────────────────────────────────────
const html = `<html><head><title>Privacy Policy | Example Shop</title><script>window.evil = 1</script></head>
<body><nav><a href="/">Home</a></nav><main><h1>Privacy Policy</h1>
<h2>Sharing</h2><p>We do not sell your personal information.</p><ul><li><p>We collect your delivery address.</p></li></ul>
</main><footer><a href="/legal/privacy-notice">Privacy notice</a> <a href="/terms">Terms</a></footer></body></html>`;
const ex = extractPolicyText(html, "https://example.com/privacy");
check(ex.text.includes("## Sharing") && ex.text.includes("We do not sell your personal information."), "extract keeps section headings and text");
check(ex.title.startsWith("Privacy Policy"), "page title kept separately");
check((ex.text.match(/delivery address/g) ?? []).length === 1, "nested blocks not duplicated");
check(!ex.text.includes("window.evil"), "scripts not included");
check(looksLikePrivacyPolicy(html, "https://example.com/privacy"), "page recognised as a privacy policy");
check(privacyLinks(html, "https://example.com/")[0] === "https://example.com/legal/privacy-notice", "privacy link found on page");

// Accordion-style policy: many separate sections. Readability may keep just one; we must keep all.
const accordion = `<html><head><title>Privacy Policy</title></head><body><nav>Shop Brands Sale</nav><main>` +
  Array.from({ length: 8 }, (_, i) => `<section><h2>Part ${i + 1}</h2><div class="panel"><p>${"Policy sentence for part " + (i + 1) + ". ".repeat(1)}${"More detail about how we handle your information in this part. ".repeat(i === 3 ? 30 : 6)}</p></div></section>`).join("") +
  `</main><footer>Copyright</footer></body></html>`;
const acc = extractPolicyText(accordion, "https://example.com/privacy");
check(acc.text.includes("## Part 1") && acc.text.includes("## Part 8"), "accordion: every section kept, not just the longest");
check(!acc.text.includes("Shop Brands Sale") && !acc.text.includes("Copyright"), "accordion: nav and footer dropped");

// Script-heavy app shell: script source must never be read as policy text.
const shell = `<html><head><title>App</title><script>var supportsES2015=function(){return 1}</script></head><body><div id="root"><div>We collect your email address.</div></div><script>window.boot()</script><noscript>Enable JavaScript</noscript></body></html>`;
const sh = extractPolicyText(shell, "https://example.com/privacy");
check(sh.text.includes("We collect your email address.") && !/supportsES2015|window\.boot|Enable JavaScript/.test(sh.text), "script and noscript text never extracted");

// ── Validation + merge (simulated Claude output for the invented policy) ───
const blank: ChunkAnalysis = {
  policy_last_updated: { date: null, quote: null }, policy_region: "not_stated", data_collected: [],
  sells_data: { answer: "not_stated", quote: null }, shares_for_ads: { answer: "not_stated", quote: null },
  data_stored_overseas: { answer: "not_stated", countries: [], quote: null },
  retention_after_deletion: { summary: null, quote: null }, deletion_method: { answer: "not_stated", quote: null },
  deletion_url: { url: null, quote: null }, privacy_contact_email: { email: null, quote: null },
  governing_law: { law: null, quote: null }, user_controls: [], notes: "",
};
const chunkA: ChunkAnalysis = {
  ...blank,
  policy_last_updated: { date: "2025-03-01", quote: "Last updated: 1 March 2025" },
  policy_region: "AU",
  data_collected: [
    { type: "name", quote: "We collect your name, email address and delivery address" },
    { type: "address", quote: "We collect your name, email address and delivery address" },
    { type: "dob", quote: "we also collect your date of birth" },
    { type: "biometrics", quote: "We collect your fingerprints" },                 // invented: must be dropped
  ],
  sells_data: { answer: "no", quote: "We do not sell your personal information." },
  shares_for_ads: { answer: "yes", quote: "We share information with advertising partners to show you relevant ads" },
  data_stored_overseas: { answer: "yes", countries: ["United States", "Philippines"], quote: "Our service providers in the United States and the Philippines may store or process your information." },
  user_controls: [
    { control: "ad_personalisation", how: "Turn off personalised ads in Settings > Privacy.", url: "https://example-shop.com.au/settings/privacy", quote: "You can turn off personalised ads in Settings > Privacy" },
    { control: "marketing_emails", how: "Unsubscribe from marketing emails.", url: "https://made-up.example/unsub", quote: "You can unsubscribe from marketing emails at any time." }, // URL not in text: dropped
  ],
};
const chunkB: ChunkAnalysis = {
  ...blank,
  sells_data: { answer: "yes", quote: "We sell data to brokers" },                     // invented: must become not_stated
  retention_after_deletion: { summary: "Kept up to 7 years after closure for tax reasons", quote: "We may retain records for up to 7 years after your account is closed for tax reasons." },
  deletion_method: { answer: "self_serve", quote: "You can delete your account yourself in Settings > Account > Close account." },
  privacy_contact_email: { email: "privacy@example-shop.com.au", quote: "Contact our privacy officer at privacy@example-shop.com.au." },
  governing_law: { law: "Australian Privacy Act 1988", quote: "in accordance with the Privacy Act 1988 (Cth)" },
  deletion_url: { url: "https://example-shop.com.au/delete-me", quote: "You can delete your account yourself" }, // URL not in text: dropped
};
const vA = validateChunk(chunkA, POLICY), vB = validateChunk(chunkB, POLICY);
check(vA.dropped === 1 && !vA.chunk.data_collected.some((d) => d.type === "biometrics"), "invented data_collected quote dropped");
check(vA.chunk.user_controls.find((u) => u.control === "marketing_emails")?.url === null, "control URL not in text is removed");
check(vB.chunk.sells_data.answer === "not_stated", "answer with invented quote becomes not_stated");
check(vB.chunk.deletion_url.url === null, "deletion URL not in the policy is removed");

const merged = mergeChunks([vA.chunk, vB.chunk], "https://example-shop.com.au/privacy", vA.dropped + vB.dropped);
check(merged.sells_data === "no", "sells_data: validated 'no' survives (invented 'yes' was dropped)");
check(merged.shares_for_ads === "yes" && !!merged.evidence.shares_for_ads, "shares_for_ads yes, with evidence");
check(merged.deletion_method === "self_serve", "deletion method from second chunk");
check(/7 years/.test(merged.retention_after_deletion), "retention summary kept");
check(merged.data_stored_overseas === "yes" && merged.overseas_countries.length === 2, "overseas countries merged");
check(merged.policy_last_updated === "2025-03-01" && merged.policy_region === "AU", "last updated and region");
// 2 quotes weren't in the text (fingerprints, "sell to brokers"). The deletion-URL quote was real;
// only its invented URL was removed, which doesn't count as a dropped quote.
check(merged.dropped_quotes === 2, `dropped quote count recorded (${merged.dropped_quotes})`);
check(JSON.stringify(policyPiiTypes(merged).sort()) === JSON.stringify(["address", "dob", "name"]), "policy PII maps to name/address/dob");

const conflict = mergeChunks([
  { ...blank, sells_data: { answer: "no", quote: "q" } },
  { ...blank, sells_data: { answer: "yes", quote: "q2" } },
], "u", 0);
check(conflict.sells_data === "yes" && /both yes and no/.test(conflict.notes), "conflicting chunks: protective 'yes' wins, noted");

const twoOthers = mergeChunks([{ ...blank, user_controls: [
  { control: "other", how: "Change cookie settings.", url: null, quote: "You can change your cookie settings" },
  { control: "other", how: "Object to AI training.", url: null, quote: "You can object to AI training" },
] }, { ...blank, user_controls: [{ control: "other", how: "Change cookie settings.", url: null, quote: "You can change your cookie settings" }] }], "u", 0);
check(twoOthers.user_controls.length === 2, "two different 'other' settings both kept; exact repeat merged");

// ── Links are kept only as clean web addresses ─────────────────────────────
import { cleanUrl } from "../lib/policy/merge";
check(cleanUrl("[www.google.com/settings/ads](https://www.google.com/settings/ads)") === "https://www.google.com/settings/ads", "markdown link cleaned to its URL");
check(cleanUrl("www.example.com/privacy") === null && cleanUrl(null) === null, "non-URL values become null");
check(cleanUrl("https://example.com/delete.") === "https://example.com/delete", "trailing punctuation trimmed");

// ── Risk wording never treats "not stated" as "no" ─────────────────────────
const r1 = scoreRisk({ pii: [], policy: { status: "ok", deletion_method: "not_stated" } });
check(r1.reasons.includes("Policy doesn't say how to delete your account") && !r1.reasons.includes("No self-serve account deletion"), "not_stated deletion has its own wording");
const r2 = scoreRisk({ pii: [], policy: { status: "policy_not_found", sells_data: "yes" } });
check(r2.score === 0, "a non-ok analysis doesn't affect risk");

// ── Re-check schedule ──────────────────────────────────────────────────────
const day = 86_400_000, now = Date.now();
const p = (status: "ok" | "policy_not_found", daysAgo: number) =>
  ({ domain: "d", url: null, content_hash: null, analysis: { ...merged, status }, fetched_at: new Date(now - daysAgo * day).toISOString() });
check(isDue(undefined), "never analysed: due");
check(!isDue(p("ok", 10), now) && isDue(p("ok", 31), now), "ok analysis re-checked after 30 days");
check(!isDue(p("policy_not_found", 3), now) && isDue(p("policy_not_found", 8), now), "not-found retried after 7 days");

console.log(failed ? `\n${failed} failed` : "\nAll policy tests passed");
process.exitCode = failed ? 1 : 0;
