/**
 * App-wide constants. To rename the product, change APP_NAME here and nowhere else.
 * (Docs and the SQL comment say "Privacy Project" as plain text; update those by search.)
 */
export const APP_NAME = "Privacy Project";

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
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
