import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { startEmailVerification } from "@/lib/verify-email";

/** Add a non-Gmail address. It gets a code; once verified it's used for breach monitoring. */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    const { email } = await req.json();
    return NextResponse.json(await startEmailVerification(user.id, String(email ?? "")));
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
