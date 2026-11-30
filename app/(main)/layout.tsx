import { redirect } from "next/navigation";
import { Header, BottomNav } from "@/components/chrome";
import { loadAppData, openAlerts } from "@/lib/app-data";
import { appUrl } from "@/lib/config";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const data = await loadAppData();
  if (!data) redirect(appUrl("/login?next=/footprint"));
  return (
    <>
      <Header bell unread={openAlerts(data).length} />
      <main>{children}</main>
      <BottomNav />
    </>
  );
}
