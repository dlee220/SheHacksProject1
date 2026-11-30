import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { exchangeCode } from "@/lib/google";
import { encrypt, safeEqual } from "@/lib/crypto";
import { appUrl } from "@/lib/config";

export async function GET(req: NextRequest) {
  const back = (q: string) => {
    const res = NextResponse.redirect(appUrl(`/dashboard?${q}`));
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
  let email: string, refreshToken: string | null;
  try {
    ({ email, refreshToken } = await exchangeCode(code));
  } catch (e: unknown) {
    // Log only the status: Google client errors carry the request config (code, tokens).
    const status = (e as { response?: { status?: number } })?.response?.status;
    console.error("google connect failed", { status });
    return back("connect=failed");
  }
  if (!refreshToken) return back("connect=no_refresh_token");

  const db = adminClient();
  const { data: mailbox, error } = await db.from("mailboxes").upsert({
    user_id: user.id, email, verified_via: "google",
    verified_at: new Date().toISOString(), scan_enabled: true,
  }, { onConflict: "user_id,email" }).select("id").single();
  if (error || !mailbox) return back("connect=failed");

  await db.from("mailbox_secrets").upsert({ mailbox_id: mailbox.id, refresh_token_enc: encrypt(refreshToken) });
  return back(`connected=${encodeURIComponent(email)}&mailbox=${mailbox.id}`);
}
