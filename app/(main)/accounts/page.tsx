import { loadAppData, openAlerts } from "@/lib/app-data";
import { CATEGORIES } from "@/lib/categories";
import { deletionLabel, deletionProgress, deletionSummary } from "@/lib/deletion";
import { Intro, Section, PrimaryLink } from "@/components/ui";
import { AccountList, type ListAccount } from "@/components/account-list";

export default async function Accounts({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const data = (await loadAppData())!;
  const open = openAlerts(data);
  const list: ListAccount[] = data.accounts.map((a) => ({ ...a, hasUpdate: open.some((e) => e.accountId === a.id), deletion: deletionLabel(a) }));
  const categories = CATEGORIES.filter((c) => data.accounts.some((a) => a.category === c));
  const watching = data.accounts.filter((a) => a.monitored).length;
  const s = deletionSummary(data.accounts);
  const progress = s.total ? {
    text: `${s.total} planned · ${s.requested} requested · ${s.confirmed} confirmed${s.noResponse ? ` · ${s.noResponse} no response` : ""}`,
    percent: deletionProgress(s), done: `${s.confirmed}/${s.total}`,
  } : null;
  return (
    <>
      <Intro eyebrow="Take control" title="Your accounts. Your choice.">Choose which companies to keep an eye on, and track the ones you&apos;re deleting.</Intro>
      <div className="panel"><Section icon="shield" title={`Watching ${watching} ${watching === 1 ? "company" : "companies"}`} desc="Their breaches and policy changes appear on your Radar. Change this any time." /></div>
      <AccountList accounts={list} categories={[...categories]} manage initialTab={tab === "delete" ? "To delete" : "All"} progress={progress} />
      <p className="muted">Deleted accounts stay under To delete as &quot;Confirmed deleted&quot;, so you can see your progress.</p>
      <PrimaryLink href="/connect">Manage email connections</PrimaryLink>
    </>
  );
}
