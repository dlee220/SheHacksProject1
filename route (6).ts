import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";

/** "I have an account here" / "Not mine" buttons on potential accounts. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { id } = await params;
  const { answer } = await req.json();
  if (!["mine", "not_mine"].includes(answer)) return NextResponse.json({ error: "Bad answer" }, { status: 400 });

  const update = answer === "mine"
    ? { status: "confirmed", user_confirmed: true }
    : { status: "not_mine", user_confirmed: false };
  const { error } = await adminClient().from("accounts").update(update).eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
