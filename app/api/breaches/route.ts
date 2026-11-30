import { NextResponse } from "next/server";
import { getDomain } from "tldts";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { breachesForDomains, breachesForEmail, getAllBreaches } from "@/lib/hibp";

export const maxDuration = 60;

/**
 * Two kinds of breach check:
 *  1. Email breaches: which breaches each VERIFIED address appeared in (needs HIBP key).
 *  2. Company breaches: which companies you have accounts with have been breached (free).
 */
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const db = adminClient();

  const { data: mailboxes } = await db.from("mailboxes")
    .select("id, email").eq("user_id", user.id).not("verified_at", "is", null);

  const emailResults: Record<string, string> = {};
  for (const mb of mailboxes ?? []) {
    const r = await breachesForEmail(mb.email);
    emailResults[mb.email] = r.status;
    if (r.status !== "ok") continue;
    if (r.breaches.length) {
      await db.from("mailbox_breaches").upsert(r.breaches.map((b) => ({
        user_id: user.id, mailbox_id: mb.id, breach_name: b.Name, title: b.Title,
        domain: b.Domain ? getDomain(b.Domain) : null, breach_date: b.BreachDate,
        data_classes: b.DataClasses, is_verified: b.IsVerified,
      })), { onConflict: "mailbox_id,breach_name" });
    }
    await db.from("mailboxes").update({ last_breach_check_at: new Date().toISOString() }).eq("id", mb.id);
  }

  const { data: accounts } = await db.from("accounts")
    .select("domain, company_name").eq("user_id", user.id).neq("status", "not_mine");
  const all = await getAllBreaches();
  const byDomain = breachesForDomains(all, [...new Set((accounts ?? []).map((a) => a.domain))]);
  const companyBreaches = (accounts ?? []).flatMap((a) =>
    (byDomain.get(a.domain) ?? []).map((b) => ({
      company: a.company_name, domain: a.domain, breach: b.Title,
      date: b.BreachDate, dataClasses: b.DataClasses,
    })));

  return NextResponse.json({ emailResults, companyBreaches });
}
