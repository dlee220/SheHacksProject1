/**
 * App-wide constants. The product name lives here and nowhere else in code.
 * (Docs and the SQL comment say "Optaway" as plain text; update those by search if it changes.)
 */
export const APP_NAME = "Optaway";

/**
 * Absolute URL on this deployment, built from NEXT_PUBLIC_APP_URL
 * (e.g. https://your-app.vercel.app). Every redirect and OAuth/magic-link return
 * URL goes through here, so the app never guesses its own host from request headers.
 *
 * NEXT_PUBLIC_* values are baked in at build time: after changing it in Vercel, redeploy.
 */
export function appUrl(path = "/"): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (!base) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return new URL(path, `${base}/`).toString();
}

/** Only allow same-site relative paths after sign-in (blocks open redirects like //evil.com). */
export function safeNextPath(next: string | null | undefined, fallback = "/footprint"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
