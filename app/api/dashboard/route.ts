import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Everything the dashboard needs, read as the user (RLS applies). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const [mailboxes, accounts, breaches, requests] = await Promise.all([
    supabase.from("mailboxes").select("id, email, verified_via, verified_at, scan_enabled, last_scan_at, last_breach_check_at"),
    supabase.from("accounts").select("*, pii_findings(type, source, evidence, seen_at)")
      .neq("status", "not_mine").order("risk_score", { ascending: false }),
    supabase.from("mailbox_breaches").select("*").order("breach_date", { ascending: false }),
    supabase.from("deletion_requests").select("*"),
  ]);

  const acc = accounts.data ?? [];
  // Shared policy analyses for the user's companies (public data; RLS allows signed-in reads).
  const domains = [...new Set(acc.map((a: any) => a.domain as string))];
  const { data: policies } = await supabase.from("policies")
    .select("domain, url, analysis, fetched_at").in("domain", domains.length ? domains : ["-"]);
  const holds = (t: string) => acc.filter((a: any) => a.pii_findings?.some((p: any) => p.type === t && p.source === "email")).length;

  return NextResponse.json({
    mailboxes: mailboxes.data ?? [],
    summary: {
      confirmed: acc.filter((a: any) => a.status === "confirmed").length,
      potential: acc.filter((a: any) => a.status === "potential").length,
      highRisk: acc.filter((a: any) => a.risk_level === "high").length,
      holdAddress: holds("address"),
      holdDob: holds("dob"),
      emailBreaches: breaches.data?.length ?? 0,
    },
    accounts: acc,
    breaches: breaches.data ?? [],
    deletionRequests: requests.data ?? [],
    policies: policies ?? [],
  });
}
