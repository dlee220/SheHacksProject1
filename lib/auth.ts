import { createClient } from "./supabase/server";
import { appUrl, safeNextPath } from "./config";

export type MagicLinkResult = { ok: true } | { ok: false; error: string };

/**
 * Emails a Supabase magic link. The link returns to /auth/callback on NEXT_PUBLIC_APP_URL,
 * which must be listed under Supabase → Authentication → URL Configuration → Redirect URLs.
 * Uses PKCE, so the link has to be opened in the same browser that asked for it.
 */
export async function sendMagicLink(rawEmail: string, next?: string | null): Promise<MagicLinkResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email address" };

  const callback = appUrl(`/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callback, shouldCreateUser: true },
  });
  if (error) {
    // Status, code and message only (no addresses or keys). Shows in Vercel → Logs.
    console.error("magic link failed", { status: error.status, code: error.code, message: error.message });
    // Supabase's free email sender is limited to a few emails an hour.
    if (error.status === 429) return { ok: false, error: "Too many sign-in emails. Wait a few minutes and try again" };
    // The code (e.g. unexpected_failure, email_address_invalid) helps diagnose setup problems.
    const ref = error.code ?? (error.status ? `HTTP ${error.status}` : "network");
    return { ok: false, error: `We couldn't send the sign-in link. Try again (${ref})` };
  }
  return { ok: true };
}
