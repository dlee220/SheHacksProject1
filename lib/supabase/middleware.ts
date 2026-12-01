import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "../config";

/** Pages that need a signed-in user. API routes check auth themselves and return 401. */
const PROTECTED = ["/footprint", "/accounts", "/radar", "/learn", "/connect", "/scan", "/smoke", "/dashboard", "/settings"];

/**
 * Refreshes the Supabase session cookie on every request (per @supabase/ssr docs)
 * and sends signed-out visitors on protected pages to /login.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet, headers) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // No-cache headers so a CDN never serves one user's session cookie to another.
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );

  // Don't put code between createServerClient and getUser(): getUser() is what refreshes the session.
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // Sample-data screenshot mode (dev server + flag only; see lib/app-data.ts isPreview()).
  const preview = process.env.NODE_ENV === "development" && process.env.OPTAWAY_PREVIEW === "1";
  if (!user && !preview && PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) {
    const redirect = NextResponse.redirect(appUrl(`/login?next=${encodeURIComponent(path)}`));
    // Keep any refreshed/cleared auth cookies on the redirect.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.headers.set("cache-control", "private, no-store");
    return redirect;
  }
  return response;
}
