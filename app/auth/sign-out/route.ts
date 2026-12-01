import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/config";

/** POST only, so a link or prefetch can't sign someone out. */
export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(appUrl("/welcome"), { status: 303 });
}
