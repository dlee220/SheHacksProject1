import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import type { PolicyRunResult } from "@/lib/policy";
import type { PolicyAnalysis } from "@/lib/policy/types";

export const maxDuration = 300; // seconds; depends on your Vercel plan
const TIME_BUDGET_MS = 200_000; // stop starting new policies after this, so the response gets back in time

/**
 * Analyse the privacy policies of the signed-in user's own companies.
 * Body: {} = every company that's due; { domain } = one of the user's companies;
 * { domain, force: true } = re-analyse it even if fresh (for testing prompt changes).
 * Only domains from the user's own accounts are accepted, so nobody can use this to
 * fetch arbitrary sites or run up the Claude bill.
 */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY || !process.env.ANTHROPIC_MODEL) {
    return NextResponse.json({
      error: "Policy analysis isn't set up yet: add ANTHROPIC_API_KEY and ANTHROPIC_MODEL in Vercel, then redeploy.",
    }, { status: 503 });
  }

  // Load the pipeline (jsdom etc.) only when it's actually needed, so a missing key or a
  // library that can't start on this server gives a clear JSON error instead of a crash.
  let pipeline: typeof import("@/lib/policy");
  try {
    pipeline = await import("@/lib/policy");
  } catch (e: unknown) {
    console.error("policy pipeline failed to load", { message: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "Policy analysis couldn't start on this server. Check Vercel → Logs." }, { status: 500 });
  }
  const { analyseDomainForUser, isDue } = pipeline;

  let body: { domain?: unknown; force?: unknown } = {};
  try { body = await req.json(); } catch { /* empty body is fine */ }
  const wanted = typeof body.domain === "string" ? body.domain.trim().toLowerCase() : null;
  const force = body.force === true && !!wanted;

  const db = adminClient();
  const { data: accounts, error } = await db.from("accounts")
    .select("domain").eq("user_id", user.id).neq("status", "not_mine");
  if (error) return NextResponse.json({ error: "Couldn't load your accounts" }, { status: 500 });
  const domains = [...new Set((accounts ?? []).map((a) => a.domain as string))].sort();
  if (wanted && !domains.includes(wanted)) {
    return NextResponse.json({ error: "That company isn't one of your accounts" }, { status: 400 });
  }

  let todo = wanted ? [wanted] : domains;
  if (!force) {
    const { data: stored } = await db.from("policies").select("domain, url, content_hash, analysis, fetched_at")
      .in("domain", todo.length ? todo : ["-"]);
    const byDomain = new Map((stored ?? []).map((p) => [p.domain as string, p as { domain: string; url: string | null; content_hash: string | null; analysis: PolicyAnalysis | null; fetched_at: string | null }]));
    todo = todo.filter((d) => isDue(byDomain.get(d)));
  }

  const started = Date.now();
  const results: PolicyRunResult[] = [];
  for (const domain of todo) {
    if (Date.now() - started > TIME_BUDGET_MS) break;
    try {
      results.push(await analyseDomainForUser(user.id, domain, { force }));
    } catch (e: unknown) {
      console.error("policy run failed", { domain, message: e instanceof Error ? e.message : String(e) });
      results.push({ domain, status: "analysis_failed", url: null, error: e instanceof Error ? e.message : "Failed" });
    }
  }

  return NextResponse.json({
    results,
    remaining: todo.length - results.length, // call again to continue
    configured: Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_MODEL),
  });
}
