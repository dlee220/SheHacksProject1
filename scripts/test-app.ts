/**
 * Offline tests for the app's view logic: advice verdicts, Radar alerts, policy wording,
 * categories. Uses the real verified demo analyses (supabase/seed/analyses) with invented accounts.
 * Run: npm run test:app
 */
import { previewData } from "../lib/preview-data";
import { adviceFor } from "../lib/advice";
import { alertsFor, isAlertKey } from "../lib/alerts";
import { policyPoints } from "../lib/policy-view";
import { categoryFor, logoTile } from "../lib/categories";
import { openAlerts } from "../lib/app-data";
import type { AccountVM } from "../lib/app-types";
import { deletionLabel, deletionMailto, deletionProgress, deletionStage, deletionSummary, followUpMailto } from "../lib/deletion";
import { groupFor, rowReason, whereInfo, whereInfoSummary } from "../lib/footprint";

let failed = 0;
const check = (ok: boolean, msg: string) => { if (ok) console.log("pass:", msg); else { console.error("FAIL:", msg); failed++; } };
const NOW = new Date("2026-12-01").getTime();

const data = previewData();
const by = (d: string) => data.accounts.find((a) => a.domain === d)!;

// ── Advice ─────────────────────────────────────────────────────────────────
const pin = adviceFor(by("pinterest.com"), NOW);
check(pin.verdict === "consider_deleting", "Pinterest (policy says some sharing counts as selling) → consider deleting");
check(pin.reasons.some((r) => r.evidence?.kind === "quote" && r.evidence.text.includes("selling")), "selling reason carries the exact quote");
const kmart = adviceFor(by("kmart.com.au"), NOW);
check(kmart.verdict === "tighten", "Kmart (active, ads sharing) → keep but tighten");
check(kmart.deletion.method === "not_stated" && /doesn't say/.test(kmart.deletion.text), "Kmart deletion route says the policy doesn't say");
check(kmart.reasons.some((r) => r.evidence?.kind === "email" && r.evidence.text.startsWith("Shipping notice")), "email evidence label used as a reason");
const seph = adviceFor(by("sephora.com.au"), NOW);
check(seph.verdict === "consider_deleting", "Sephora (inactive 26 months + DOB in emails) → consider deleting");
check(seph.reasons[0].text.includes("months"), "inactivity is the first reason");
check(seph.steps.some((s) => /two-factor/.test(s.text)), "breach adds two-factor step");
check(seph.deletion.method === "email" && seph.deletion.email === "dpo@sephora.sg", "Sephora deletion by email to their DPO");
const ig = adviceFor(by("instagram.com"), NOW);
check(ig.verdict === "tighten", "Instagram (active, says it doesn't sell) → keep but tighten");
check(ig.steps[0].quote !== null, "first step comes from the policy, with its quote");
const bare: AccountVM = { ...by("ebay.com.au"), policy: null, breaches: [], emailEvidence: [] };
check(adviceFor(bare, NOW).verdict === "unknown", "no policy and no evidence → not enough information");

// ── Alerts ─────────────────────────────────────────────────────────────────
const alerts = alertsFor(data.accounts, NOW);
const ig26 = alerts.find((e) => e.key === "breach:instagram.com:instagram")!;
check(!!ig26 && ig26.priority === "Urgent", "recent breach (2026) is urgent");
check(alerts.find((e) => e.key === "breach:sephora.com.au:sephora")?.priority === "Important", "old breach (2017) is important, not urgent");
check(/doesn't mean your own data/.test(ig26.check), "breach copy says a company breach isn't personal exposure");
check(alerts.some((e) => e.key === "review:pinterest.com:sells" && e.quote), "selling review alert carries the quote");
check(alerts.every((e) => isAlertKey(e.key)), "every alert key is valid for alert_reviews");
check(alerts[0].priority === "Urgent", "alerts sorted most urgent first");
check(!isAlertKey("x") && !isAlertKey("breach:<script>") && !isAlertKey(42), "bad alert keys rejected");
const kmartAlerts = alerts.filter((e) => e.accountId === "acc-kmart");
const open = openAlerts({ ...data, alerts, reviewed: [ig26.key] });
check(!open.some((e) => e.key === ig26.key), "reviewed alert is no longer new");
check(kmartAlerts.length > 0 && !open.some((e) => e.accountId === "acc-kmart"), "alerts for unwatched accounts aren't counted as new");

// ── Policy wording ─────────────────────────────────────────────────────────
const kp = policyPoints(by("kmart.com.au").policy!);
const del = kp.find((p) => p.key === "delete")!;
check(/doesn't say/.test(del.summary) && del.quotes.length === 0, "not_stated deletion is said plainly, with no fake quote");
const sell = kp.find((p) => p.key === "sell")!;
check(/doesn't say/.test(sell.summary) && !/doesn't sell/.test(sell.summary), "not_stated selling is never shown as 'doesn't sell'");
const igSell = policyPoints(by("instagram.com").policy!).find((p) => p.key === "sell")!;
check(igSell.tone === "good" && igSell.quotes[0].includes("never will"), "Instagram's 'we don't sell' is shown as good, with its quote");
check(kp.every((p) => p.quotes.every((q) => q.length > 5)), "every quote shown is non-empty");

// ── Categories and tiles ───────────────────────────────────────────────────
check(categoryFor("ebay.com.au") === "Shopping" && categoryFor("instagram.com") === "Social media", "known categories");
check(categoryFor("example.org") === "Other" && categoryFor("service.nsw.gov.au") === "Government", "fallback categories");
check(logoTile("THE ICONIC").label === "TI" && logoTile("eBay").label === "E", "tile labels");
check(logoTile("Kmart").colour === logoTile("Kmart").colour, "tile colour is stable");

// ── Deletion tracking ──────────────────────────────────────────────────────
const D = (status: "not_started" | "requested" | "confirmed_deleted" | "no_response", sentAt: string | null = null, followUpAt: string | null = null) => ({ status, sentAt, followUpAt });
check(deletionStage({ decision: "keep", deletion: null }, NOW) === "none", "no plan → none");
check(deletionStage({ decision: "delete", deletion: null }, NOW) === "planned", "plan to delete → planned");
check(deletionStage({ decision: "delete", deletion: D("requested", "2026-11-28", "2026-12-28") }, NOW) === "waiting", "request sent, before follow-up date → waiting");
check(deletionStage({ decision: "delete", deletion: D("requested", "2026-10-01", "2026-10-31") }, NOW) === "overdue", "past follow-up date → overdue");
check(deletionStage({ decision: "keep", deletion: D("confirmed_deleted", "2026-10-01") }, NOW) === "confirmed", "confirmed wins over decision");
check(deletionLabel({ decision: "delete", deletion: D("requested", "2026-10-01", "2026-10-31") }, NOW)?.tag === "Follow up now", "overdue label says follow up now");
const sum = deletionSummary(data.accounts, NOW);
check(sum.total === 2 && sum.requested === 1 && sum.planned === 1 && sum.confirmed === 0, "preview: 2 planned, 1 requested, 0 confirmed");
check(deletionProgress(sum) === 25, "sent request counts half-way: 25%");
check(deletionProgress({ total: 2, planned: 0, requested: 0, confirmed: 2, noResponse: 0 }) === 100, "all confirmed → 100%");
const m = deletionMailto("Sephora", "dpo@sephora.sg");
check(m.startsWith("mailto:dpo@sephora.sg?subject=") && decodeURIComponent(m).includes("delete my Sephora account"), "request email prefilled");
check(decodeURIComponent(followUpMailto("Sephora", "dpo@sephora.sg", "2026-11-28")).includes("30 days"), "follow-up email cites the 30-day expectation");
check(!decodeURIComponent(m).match(/date of birth|address:/i), "request email never includes DOB or address");

// ── Calmer badge ───────────────────────────────────────────────────────────
const badge = openAlerts(data);
check(badge.every((e) => e.type !== "Recommended reviews"), "recommended reviews don't count towards the bell");
check(badge.length === 2, `bell shows 2 (breaches), not every review (got ${badge.length})`);

// ── Footprint answer and groups ────────────────────────────────────────────
const info = whereInfo(data.accounts);
const dob = info.find((l) => l.type === "dob")!;
check(dob.proven.length === 1 && dob.proven[0].name === "Sephora" && dob.mayCollect >= 3, "DOB: 1 proven by email (Sephora), others only 'may collect'");
check(info.find((l) => l.type === "address")!.proven[0].evidence.startsWith("Shipping notice"), "address proven by a shipping notice label");
const sumInfo = whereInfoSummary(data.accounts);
check(sumInfo.proven.length === 2 && sumInfo.mayCollect?.count === 3 && sumInfo.mayCollect.what === "date of birth or address", "summary: 2 proven lines + one combined 'may collect' line");
check(rowReason(by("instagram.com"), NOW) === "Shares data for ads", "Instagram row skips the breach (shown as a tag) and reads as a phrase");
check(rowReason(by("kmart.com.au"), NOW) === "Has your address", "Kmart row: Has your address");
check(groupFor(by("ebay.com.au"), NOW).group === "not_sure", "potential account grouped as not sure");
check(groupFor(by("pinterest.com"), NOW).group === "consider_deleting", "Pinterest grouped under consider deleting");

console.log(failed ? `\n${failed} failed` : "\nAll app tests passed");
process.exitCode = failed ? 1 : 0;
