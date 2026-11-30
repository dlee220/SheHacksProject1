import { loadAppData, openAlerts } from "@/lib/app-data";
import { CATEGORIES } from "@/lib/categories";
import { Intro, Section, PrimaryLink } from "@/components/ui";
import { AccountList, type ListAccount } from "@/components/account-list";

export default async function Accounts() {
  const data = (await loadAppData())!;
  const open = openAlerts(data);
  const list: ListAccount[] = data.accounts.map((a) => ({ ...a, hasUpdate: open.some((e) => e.accountId === a.id) }));
  const categories = CATEGORIES.filter((c) => data.accounts.some((a) => a.category === c));
  const watching = data.accounts.filter((a) => a.monitored).length;
  return (
    <>
      <Intro eyebrow="Take control" title="Your accounts. Your choice.">Choose which companies to keep an eye on.</Intro>
      <div className="panel"><Section icon="shield" title={`Watching ${watching} ${watching === 1 ? "company" : "companies"}`} desc="Their breaches and policy changes appear on your Radar. Change this any time." /></div>
      <AccountList accounts={list} categories={[...categories]} manage />
      <PrimaryLink href="/connect">Manage email connections</PrimaryLink>
    </>
  );
}
