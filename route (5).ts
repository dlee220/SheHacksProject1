import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { scanMailbox } from "@/lib/scan";

export const maxDuration = 300; // seconds; depends on your Vercel plan

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    const { mailboxId } = await req.json();
    return NextResponse.json(await scanMailbox(user.id, String(mailboxId)));
  } catch (e: any) {
    console.error("scan failed", e);
    return NextResponse.json({ error: e.message ?? "Scan failed" }, { status: 500 });
  }
}
