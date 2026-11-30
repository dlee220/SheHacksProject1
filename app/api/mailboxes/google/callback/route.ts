import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { exchangeCode, revokeToken } from "@/lib/google";
import { safeEqual } from "@/lib/crypto";
import { sealGmailAccess } from "@/lib/gmail-access";
import { appUrl } from "@/lib/config";

export async function GET(req: NextRequest) {
  const back = (q: string) => {
    // Success goes straight to the scan (access is one-time); failures go back to Connect.
    const res = NextResponse.redirect(appUrl(q.startsWith("connected=") ? `/scan?${q}` : `/connect?${q}`));
    res.cookies.delete("g_oauth_state");
    return res;
  };

  const user = await currentUser();
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") ?? "";
  const [cookieState, cookieUser] = (req.cookies.get("g_oauth_state")?.value ?? "").split(".");

  if (req.nextUrl.searchParams.get("error")) return back("connect=cancelled");
  if (!user || !code || !cookieState || !safeEqual(state, cookieState) || cookieUser !== user.id) {
    return back("connect=failed");
  }

  // Signing in to Google proves the person controls this inbox, so it counts as verified.
  let email: string, accessToken: string, expiresAt: number;
  try {
    ({ email, accessToken, expiresAt } = await exchangeCode(code));
  } catch (e: unknown) {
    // Log only the status: Google client errors carry the request config (code, tokens).
    const status = (e as { response?: { status?: number } })?.response?.status;
    console.error("google connect failed", { status });
    return back("connect=failed");
  }

  const db = adminClient();
  const { data: mailbox, error } = await db.from("mailboxes").upsert({
    user_id: user.id, email, verified_via: "google",
    verified_at: new Date().toISOString(), scan_enabled: true,
  }, { onConflict: "user_id,email" }).select("id").single();
  if (error || !mailbox) {
    await revokeToken(accessToken);
    return back("connect=failed");
  }

  // One-time access: the token goes only into an encrypted cookie for /api/scan, never the database.
  const res = back(`connected=${encodeURIComponent(email)}&mailbox=${mailbox.id}`);
  const c = sealGmailAccess(user.id, mailbox.id, accessToken, expiresAt);
  res.cookies.set(c.name, c.value, c.options);
  return res;
}
