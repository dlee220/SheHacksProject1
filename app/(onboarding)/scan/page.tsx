import { redirect } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { appUrl } from "@/lib/config";
import { ScanRunner } from "./scan-runner";

export default async function Scan({ searchParams }: { searchParams: Promise<{ mailbox?: string; connected?: string }> }) {
  const data = await loadAppData();
  if (!data) redirect(appUrl("/login?next=/connect"));
  const { mailbox, connected } = await searchParams;
  const known = data.mailboxes.find((m) => m.id === mailbox && m.scanEnabled);
  if (!known) redirect(appUrl("/connect"));
  return <ScanRunner mailboxId={known.id} email={connected ?? known.email} />;
}
