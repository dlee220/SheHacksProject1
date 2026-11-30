import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { scanMailbox } from "@/lib/scan";
import { revokeToken } from "@/lib/google";
import { GMAIL_ACCESS_COOKIE, GMAIL_ACCESS_PATH, openGmailAccess } from "@/lib/gmail-access";

export const maxDuration = 300; // seconds; depends on your Vercel plan

const RECONNECT = "Connect this Gmail account again to scan it. Access is one-time and lasts up to an hour.";

/**
 * One-time scan. Uses the access token from the encrypted cookie set when the user
 * connected Gmail, then revokes it with Google and clears the cookie, success or not.
 */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  let mailboxId: string;
  try {
    mailboxId = String((await req.json()).mailboxId ?? "");
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const access = openGmailAccess(req.cookies.get(GMAIL_ACCESS_COOKIE)?.value, user.id);
  // Access for a different inbox stays untouched, so the user can still scan that one.
  if (!access.ok || access.mailboxId !== mailboxId) {
    return NextResponse.json({ error: RECONNECT, reconnect: true }, { status: 409 });
  }

  let res: NextResponse;
  try {
    const result = await scanMailbox(user.id, mailboxId, access.accessToken);
    const accessRevoked = await revokeToken(access.accessToken);
    res = NextResponse.json({ ...result, accessRevoked });
  } catch (e: unknown) {
    await revokeToken(access.accessToken);
    // Never log the error object: Google client errors include the request's auth headers.
    const err = e as { message?: string; response?: { status?: number } };
    console.error("scan failed", { status: err.response?.status, message: err.message });
    res = NextResponse.json({ error: err.message ?? "Scan failed", reconnect: true }, { status: 500 });
  }
  res.cookies.set(GMAIL_ACCESS_COOKIE, "", { path: GMAIL_ACCESS_PATH, maxAge: 0 });
  return res;
}
