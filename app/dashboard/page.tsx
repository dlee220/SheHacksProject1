import { redirect } from "next/navigation";
import { appUrl } from "@/lib/config";

/** Old smoke-test address: the app's home is now /footprint (the smoke test moved to /smoke). */
export default function Dashboard() {
  redirect(appUrl("/footprint"));
}
