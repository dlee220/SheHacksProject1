import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { appUrl } from "@/lib/config";

export default async function Home() {
  redirect(appUrl((await currentUser()) ? "/dashboard" : "/login"));
}
