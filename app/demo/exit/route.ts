import { NextResponse } from "next/server";
import { appUrl } from "@/lib/config";
import { DEMO_COOKIE } from "@/lib/demo";

/** Leave the demo. POST only, so a link preview can't trigger it. */
export async function POST() {
  const res = NextResponse.redirect(appUrl("/welcome"), { status: 303 });
  res.cookies.delete(DEMO_COOKIE);
  return res;
}
