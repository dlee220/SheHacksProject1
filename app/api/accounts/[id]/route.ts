import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Update one of the signed-in user's accounts. Body (any one or more):
 *  { answer: "mine" | "not_mine" }          "I have an account" / "Not mine" on potential accounts
 *  { decision: "keep" | "later" | "delete" } the user's plan (never deletes anything at the company)
 *  { monitored: boolean }                     show this account's alerts on the Radar
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { id } = await params;

  let body: { answer?: unknown; decision?: unknown; monitored?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }

  const update: Record<string, unknown> = {};
  if (body.answer !== undefined) {
    if (body.answer === "mine") Object.assign(update, { status: "confirmed", user_confirmed: true });
    else if (body.answer === "not_mine") Object.assign(update, { status: "not_mine", user_confirmed: false });
    else return NextResponse.json({ error: "Bad answer" }, { status: 400 });
  }
  if (body.decision !== undefined) {
    if (!["keep", "later", "delete"].includes(String(body.decision))) return NextResponse.json({ error: "Bad decision" }, { status: 400 });
    update.decision = body.decision;
  }
  if (body.monitored !== undefined) {
    if (typeof body.monitored !== "boolean") return NextResponse.json({ error: "Bad monitored value" }, { status: 400 });
    update.monitored = body.monitored;
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  const { data, error } = await adminClient().from("accounts").update(update)
    .eq("id", id).eq("user_id", user.id).select("id");
  if (error) {
    console.error("account update failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: "Couldn't save that. If you just updated the app, run migration 003." }, { status: 400 });
  }
  if (!data?.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
