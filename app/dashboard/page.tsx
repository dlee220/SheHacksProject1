import { redirect } from "next/navigation";
import { appUrl } from "@/lib/config";

/** Old smoke-test address: the app's home is now /footprint (the old smoke-test page was removed). */
export default function Dashboard() {
  redirect(appUrl("/footprint"));
}
