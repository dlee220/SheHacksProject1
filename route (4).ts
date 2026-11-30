import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { confirmEmailVerification } from "@/lib/verify-email";

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    const { mailboxId, code } = await req.json();
    await confirmEmailVerification(user.id, String(mailboxId), String(code));
    return NextResponse.json({ verified: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
