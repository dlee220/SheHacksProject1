import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { isPreview } from "@/lib/app-data";
import { appUrl } from "@/lib/config";

export default async function Home() {
  redirect(appUrl(isPreview() || (await currentUser()) ? "/footprint" : "/welcome"));
}
