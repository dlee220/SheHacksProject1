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
  } catch (e: unknown) {
    // Never log the error object: Google client errors include the request's auth headers.
    const err = e as { message?: string; response?: { status?: number } };
    console.error("scan failed", { status: err.response?.status, message: err.message });
    return NextResponse.json({ error: err.message ?? "Scan failed" }, { status: 500 });
  }
}
