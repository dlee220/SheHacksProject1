import { NextResponse } from "next/server";
import { appUrl } from "@/lib/config";
import { DEMO_COOKIE, demoEnabled } from "@/lib/demo";

/** Start the public demo: sample data only, no sign-in, nothing saved. */
export async function GET() {
  if (!demoEnabled()) return NextResponse.redirect(appUrl("/welcome"));
  const res = NextResponse.redirect(appUrl("/footprint"));
  res.cookies.set(DEMO_COOKIE, "1", {
    path: "/", sameSite: "lax", secure: appUrl("/").startsWith("https:"), maxAge: 60 * 60 * 24,
  });
  res.headers.set("cache-control", "private, no-store");
  return res;
}
