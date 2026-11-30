import { adminClient } from "../supabase/admin";
import { scoreRisk } from "../risk";
import type { PiiType } from "../detect";
import { breachesForDomains, getAllBreaches } from "../hibp";
import { findPolicy } from "./find";
import { extractPolicyText } from "./extract";
import { chunkText, contentHash, wordCount } from "./text";
import { analyseChunk, AnalysisFailed, pool } from "./analyse";
import { mergeChunks, validateChunk } from "./merge";
import { emptyAnalysis, policyPiiTypes, POLICY_PII_EVIDENCE, type PolicyAnalysis } from "./types";

const RECHECK_OK_DAYS = 30;      // re-fetch analysed policies after this
const RETRY_FAILED_DAYS = 7;     // retry not-found / failed policies after this
const FORCE_COOLDOWN_MS = 10 * 60_000;

export type PolicyRunResult = {
  domain: string;
  status: PolicyAnalysis["status"] | "unchanged" | "fresh";
  url: string | null;
  chunks?: number;
  droppedQuotes?: number;
  error?: string;
};

type StoredPolicy = { domain: string; url: string | null; content_hash: string | null; analysis: PolicyAnalysis | null; fetched_at: string | null };

/** Should this domain be (re)analysed now? */
export function isDue(p: StoredPolicy | undefined, now = Date.now()): boolean {
  if (!p?.fetched_at || !p.analysis) return true;
  const ageDays = (now - new Date(p.fetched_at).getTime()) / 86_400_000;
  return ageDays >= (p.analysis.status === "ok" ? RECHECK_OK_DAYS : RETRY_FAILED_DAYS);
}

/**
 * Find, fetch, analyse and store one company's privacy policy (shared cache in
 * `policies`), then re-score the signed-in user's own accounts for that domain.
 * Other users pick up the shared analysis on their next scan.
 */
export async function analyseDomainForUser(userId: string, domain: string, opts: { force?: boolean } = {}): Promise<PolicyRunResult> {
  const db = adminClient();
  const { data: existing } = await db.from("policies").select("domain, url, content_hash, analysis, fetched_at")
    .eq("domain", domain).maybeSingle<StoredPolicy>();
  if (!opts.force && existing && !isDue(existing)) {
    return { domain, status: "fresh", url: existing.url };
  }
  // Even a forced re-run waits 10 minutes per company, so repeated clicks can't run up the Claude bill.
  if (opts.force && existing?.fetched_at && Date.now() - new Date(existing.fetched_at).getTime() < FORCE_COOLDOWN_MS) {
    return { domain, status: "fresh", url: existing.url, error: "Analysed in the last 10 minutes; try again later" };
  }

  const save = async (analysis: PolicyAnalysis, hash: string | null) => {
    await db.from("policies").upsert({
      domain, url: analysis.policy_url, content_hash: hash, analysis, fetched_at: new Date().toISOString(),
    });
    await rescoreUserAccounts(userId, domain, analysis);
  };

  // 1. Find the policy page.
  const found = await findPolicy(domain);
  if (!found.found) {
    // Keep an earlier good analysis rather than overwrite it because a fetch failed today.
    if (existing?.analysis?.status === "ok") return { domain, status: "policy_not_found", url: existing.url, error: "Couldn't fetch the policy today; kept the previous analysis" };
    await save(emptyAnalysis("policy_not_found", null, "We couldn't find their privacy policy."), null);
    return { domain, status: "policy_not_found", url: null };
  }
  if (/pdf/i.test(found.contentType)) {
    await save(emptyAnalysis("needs_browser", found.url, "The policy is a PDF, which isn't supported yet."), null);
    return { domain, status: "needs_browser", url: found.url };
  }

  // 2. Extract clean text. Very short text usually means the page needs JavaScript.
  const { text } = extractPolicyText(found.body, found.url);
  if (wordCount(text) < 500) {
    await save(emptyAnalysis("needs_browser", found.url, "The policy page needs a browser to load its text."), null);
    return { domain, status: "needs_browser", url: found.url };
  }

  // 3. Unchanged since last time? Only update fetched_at.
  const hash = contentHash(text);
  if (!opts.force && existing?.content_hash === hash && existing.analysis?.status === "ok") {
    await db.from("policies").update({ fetched_at: new Date().toISOString() }).eq("domain", domain);
    return { domain, status: "unchanged", url: found.url };
  }

  // 4. Analyse each chunk, validate every quote against that chunk, then merge.
  const chunks = chunkText(text);
  let analysis: PolicyAnalysis;
  try {
    const results = await pool(chunks, 3, (c, i) => analyseChunk(domain, i + 1, chunks.length, c));
    let dropped = 0;
    const validated = results.map((r, i) => {
      const v = validateChunk(r, chunks[i]);
      dropped += v.dropped;
      return v.chunk;
    });
    analysis = mergeChunks(validated, found.url, dropped);
    if (existing?.analysis?.status === "ok" && existing.content_hash && existing.content_hash !== hash) {
      analysis.policy_changed_at = new Date().toISOString();
    }
    console.info("policy analysed", { domain, chunks: chunks.length, droppedQuotes: dropped }); // counts only
  } catch (e: unknown) {
    const message = e instanceof AnalysisFailed ? e.message : "Analysis failed";
    console.error("policy analysis failed", { domain, message: e instanceof Error ? e.message : String(e) });
    // Never store partial guesses; keep a previous good analysis if there is one.
    if (existing?.analysis?.status !== "ok") await save(emptyAnalysis("analysis_failed", found.url, message), null);
    return { domain, status: "analysis_failed", url: found.url, error: message };
  }

  await save(analysis, hash);
  return { domain, status: "ok", url: found.url, chunks: chunks.length, droppedQuotes: analysis.dropped_quotes };
}

/** Re-score the signed-in user's accounts for one domain and record policy-sourced findings. */
async function rescoreUserAccounts(userId: string, domain: string, analysis: PolicyAnalysis) {
  const db = adminClient();
  const { data: accounts } = await db.from("accounts")
    .select("id, pii_findings(type, source)")
    .eq("user_id", userId).eq("domain", domain);
  if (!accounts?.length) return;

  const breaches = await getAllBreaches().then((all) => breachesForDomains(all, [domain]).get(domain) ?? []).catch(() => []);
  const policy = analysis.status === "ok" ? analysis : null;
  const policyPii = policyPiiTypes(policy);

  for (const acc of accounts) {
    const emailPii = (acc.pii_findings ?? []).filter((p: { source: string }) => p.source === "email")
      .map((p: { type: string }) => p.type as PiiType);
    const risk = scoreRisk({
      pii: emailPii,
      policy,
      breaches: breaches.map((b) => ({ dataClasses: b.DataClasses })),
    });
    await db.from("accounts").update({ risk_score: risk.score, risk_level: risk.level, updated_at: new Date().toISOString() })
      .eq("id", acc.id).eq("user_id", userId);
    if (policyPii.length) {
      await db.from("pii_findings").upsert(
        policyPii.map((t) => ({ user_id: userId, account_id: acc.id, type: t, source: "policy", evidence: POLICY_PII_EVIDENCE, seen_at: null })),
        { onConflict: "account_id,type,source" },
      );
    }
  }
}
