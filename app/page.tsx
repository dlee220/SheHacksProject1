import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { isPreview } from "@/lib/app-data";
import { appUrl } from "@/lib/config";
import { cookies } from "next/headers";
import { DEMO_COOKIE, isDemoCookie } from "@/lib/demo";

export default async function Home() {
  const demo = isDemoCookie((await cookies()).get(DEMO_COOKIE)?.value);
  redirect(appUrl(isPreview() || demo || (await currentUser()) ? "/footprint" : "/welcome"));
}
