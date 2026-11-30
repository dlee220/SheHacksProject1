import { loadAppData, openAlerts } from "@/lib/app-data";
import { ALERT_TYPES } from "@/lib/alerts";
import { Intro, Radar, Tag } from "@/components/ui";
import { RadarList } from "@/components/radar-list";

export default async function RadarPage() {
  const data = (await loadAppData())!;
  const watched = data.accounts.filter((a) => a.monitored);
  const byId = new Map(watched.map((a) => [a.id, a]));
  const items = data.alerts.filter((e) => byId.has(e.accountId))
    .map((e) => ({ e, tile: byId.get(e.accountId)!.tile, reviewed: data.reviewed.includes(e.key) }));
  const open = openAlerts(data).length;
  return (
    <>
      <Intro eyebrow="Live radar" title="Your privacy, in view.">Breaches, policy changes and things worth reviewing, for the companies you watch.</Intro>
      <div className="panel row">
        <div className="grow"><Tag tone="green">Watching</Tag><h1>{watched.length}</h1><small>{watched.length === 1 ? "company" : "companies"} in view · {open} new {open === 1 ? "update" : "updates"}</small></div>
        <div style={{ width: 135 }}><Radar big="●" small="radar" animate id="rd" /></div>
      </div>
      <h2>What needs your attention</h2>
      <RadarList items={items} types={ALERT_TYPES} />
      <p className="muted">Breaches come from Have I Been Pwned&apos;s public list; reviews come from each company&apos;s privacy policy. Choose which companies to watch under Accounts.</p>
    </>
  );
}
