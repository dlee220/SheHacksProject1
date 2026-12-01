import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { FOLLOW_UP_DAYS } from "@/lib/deletion";

/**
 * Track a deletion the user is doing themselves (we never contact companies).
 * Body: { accountId, action, method? }
 *   action "sent"        → I've sent my request (starts the 30-day follow-up clock)
 *          "deleted"     → I deleted it myself (self-serve) / they confirmed it
 *          "no_response" → they didn't reply
 *          "reset"       → undo tracking for this account
 *   method "self_serve" | "email" | "form" (how the user is deleting; defaults to "form")
 */
const ACTIONS = ["sent", "deleted", "no_response", "reset"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  let body: { accountId?: unknown; action?: unknown; method?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const accountId = typeof body.accountId === "string" ? body.accountId : "";
  const action = body.action as Action;
  const method = ["self_serve", "email", "form"].includes(String(body.method)) ? String(body.method) : "form";
  if (!accountId || !ACTIONS.includes(action)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const db = adminClient();
  // The account must belong to the signed-in user (hard rule 6).
  const { data: account } = await db.from("accounts").select("id").eq("id", accountId).eq("user_id", user.id).maybeSingle();
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  const fail = (e: { code?: string; message: string }) => {
    console.error("deletion tracking failed", { code: e.code, message: e.message });
    return NextResponse.json({ error: "Couldn't save that. Try again." }, { status: 400 });
  };

  if (action === "reset") {
    const { error } = await db.from("deletion_requests").delete().eq("user_id", user.id).eq("account_id", accountId);
    return error ? fail(error) : NextResponse.json({ ok: true });
  }

  const now = new Date();
  const { data: existing } = await db.from("deletion_requests").select("id, sent_at")
    .eq("user_id", user.id).eq("account_id", accountId).order("created_at", { ascending: false }).limit(1).maybeSingle();

  const fields: Record<string, unknown> =
    action === "sent" ? { status: "requested", sent_at: now.toISOString(), follow_up_at: new Date(now.getTime() + FOLLOW_UP_DAYS * 86_400_000).toISOString(), method }
    : action === "deleted" ? { status: "confirmed_deleted", sent_at: existing?.sent_at ?? now.toISOString() }
    : { status: "no_response" };

  const { error } = existing
    ? await db.from("deletion_requests").update(fields).eq("id", existing.id).eq("user_id", user.id)
    : await db.from("deletion_requests").insert({ user_id: user.id, account_id: accountId, method, ...fields });
  if (error) return fail(error);

  // Tracking a deletion means the plan is to delete.
  await db.from("accounts").update({ decision: "delete" }).eq("id", accountId).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
