import Link from "next/link";
import { loadAppData, openAlerts } from "@/lib/app-data";
import { CATEGORIES } from "@/lib/categories";
import { Intro, Radar } from "@/components/ui";
import { AccountList, type ListAccount } from "@/components/account-list";

export default async function Footprint() {
  const data = (await loadAppData())!;
  const open = openAlerts(data);
  const list: ListAccount[] = data.accounts.map((a) => ({ ...a, hasUpdate: open.some((e) => e.accountId === a.id) }));
  const categories = CATEGORIES.filter((c) => data.accounts.some((a) => a.category === c));
  const holds = (types: string[]) => data.accounts.filter((a) => a.emailEvidence.some((e) => types.includes(e.type))).length;

  return (
    <>
      <Intro eyebrow="Your overview" title="Your digital footprint.">Companies linked to your email, and what they hold.</Intro>
      <div className="panel row">
        <div className="grow">
          <small>Companies found</small>
          <h1 style={{ fontSize: 48 }}>{data.accounts.length}</h1>
          <small>{data.accounts.filter((a) => a.status === "confirmed").length} accounts · {data.accounts.filter((a) => a.status === "potential").length} not sure</small>
        </div>
        <div style={{ width: 120 }}><Radar big={String(data.accounts.length)} small="companies" id="fp" /></div>
      </div>
      <div className="grid">
        <div className="panel metric"><b>{data.accounts.filter((a) => a.monitored).length}</b><small>Watching</small></div>
        <Link className="panel metric" href="/radar" style={{ color: "inherit", textDecoration: "none", display: "block" }}><b>{open.length}</b><small>New updates</small></Link>
      </div>
      {(holds(["address"]) > 0 || holds(["dob"]) > 0) && (
        <div className="grid">
          <div className="panel metric"><b>{holds(["address"])}</b><small>Have your address (from your emails)</small></div>
          <div className="panel metric"><b>{holds(["dob"])}</b><small>Have your date of birth (from your emails)</small></div>
        </div>
      )}
      <h2>Your companies</h2>
      <AccountList accounts={list} categories={[...categories]} />
      {!data.accounts.length && <Link className="primary" href="/connect">Connect your email →</Link>}
    </>
  );
}
