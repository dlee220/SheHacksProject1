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
      {data.demo && (
        <form action="/demo/exit" method="post" className="demo-bar" role="note">
          <span><strong>Demo</strong> · sample data, nothing is saved</span>
          <button type="submit" className="link">Exit demo</button>
        </form>
      )}
      <main>{children}</main>
      <BottomNav />
    </>
  );
}
