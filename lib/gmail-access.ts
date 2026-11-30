import { decrypt, encrypt } from "./crypto";

/**
 * One-time Gmail access. The short-lived Google access token is never written to the
 * database: it lives only in this encrypted, httpOnly cookie, which the browser sends
 * to /api/scan alone. The scan uses it once, revokes it with Google and clears the cookie.
 */
export const GMAIL_ACCESS_COOKIE = "g_access";
export const GMAIL_ACCESS_PATH = "/api/scan";

type Sealed = { u: string; m: string; t: string; exp: number };

export function sealGmailAccess(userId: string, mailboxId: string, accessToken: string, expiresAt: number) {
  const value = encrypt(JSON.stringify({ u: userId, m: mailboxId, t: accessToken, exp: expiresAt } satisfies Sealed));
  const maxAge = Math.max(60, Math.floor((expiresAt - Date.now()) / 1000));
  return {
    name: GMAIL_ACCESS_COOKIE,
    value,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: GMAIL_ACCESS_PATH,
      maxAge,
    },
  };
}

export type OpenedAccess =
  | { ok: true; mailboxId: string; accessToken: string }
  | { ok: false; reason: "missing" | "expired" | "wrong_user" | "invalid" };

/** Decrypts the cookie and checks it belongs to this user and hasn't expired. */
export function openGmailAccess(cookieValue: string | undefined, userId: string): OpenedAccess {
  if (!cookieValue) return { ok: false, reason: "missing" };
  let s: Sealed;
  try {
    s = JSON.parse(decrypt(cookieValue)) as Sealed;
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (s.u !== userId) return { ok: false, reason: "wrong_user" };
  if (s.exp <= Date.now() + 30_000) return { ok: false, reason: "expired" };
  return { ok: true, mailboxId: s.m, accessToken: s.t };
}
