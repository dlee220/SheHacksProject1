import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isAlertKey } from "@/lib/alerts";

/** Mark a Radar alert reviewed (or not). Body: { key: string, reviewed: boolean } */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  let body: { key?: unknown; reviewed?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  if (!isAlertKey(body.key) || typeof body.reviewed !== "boolean") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const db = adminClient();
  const { error } = body.reviewed
    ? await db.from("alert_reviews").upsert({ user_id: user.id, alert_key: body.key }, { onConflict: "user_id,alert_key" })
    : await db.from("alert_reviews").delete().eq("user_id", user.id).eq("alert_key", body.key);
  if (error) {
    console.error("alert review failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: "Couldn't save that. If you just updated the app, run migration 003." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
