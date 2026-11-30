import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { authUrl } from "@/lib/google";
import { randomState } from "@/lib/crypto";

/** Starts "Connect a Gmail account". Can be repeated to link several Gmail accounts. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL));

  const state = randomState();
  const res = NextResponse.redirect(authUrl(state));
  res.cookies.set("g_oauth_state", `${state}.${user.id}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/",
  });
  return res;
}
