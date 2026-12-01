import Link from "next/link";
import { loadAppData } from "@/lib/app-data";
import { GROUP_COLOUR, GROUP_ORDER, GROUP_TITLE, groupFor, rowReason, whereInfoSummary, type Group } from "@/lib/footprint";
import { deletionLabel, deletionProgress, deletionSummary } from "@/lib/deletion";
import type { AccountVM } from "@/lib/app-types";
import { Intro, LogoTile, Tag } from "@/components/ui";
import { RadarDots } from "@/components/radar-dots";

export default async function Footprint() {
  const data = (await loadAppData())!;
  if (!data.accounts.length) {
    return (
      <>
        <Intro eyebrow="Your overview" title="Your digital footprint.">Connect your email to find the companies that hold your information.</Intro>
        <Link className="primary" href="/connect">Connect your email →</Link>
      </>
    );
  }

  const grouped = data.accounts.map((a) => ({ a, ...groupFor(a) }));
  const byGroup = (g: Group) => grouped.filter((x) => x.group === g);
  const info = whereInfoSummary(data.accounts);
  const dels = deletionSummary(data.accounts);
  const nextFollowUp = data.accounts
    .filter((a) => a.deletion?.status === "requested" && a.deletion.followUpAt)
    .sort((x, y) => x.deletion!.followUpAt!.localeCompare(y.deletion!.followUpAt!))[0];
  const usedGroups = GROUP_ORDER.filter((g) => byGroup(g).length);

  return (
    <>
      <Intro eyebrow="Your overview" title="Your digital footprint." />

      <div className="panel">
        <RadarDots items={GROUP_ORDER.flatMap((g) => byGroup(g).map(({ a, group }) => ({ id: a.id, name: a.name, label: a.tile.label, group })))} />
        <div className="legend" style={{ justifyContent: "center" }}>
          {usedGroups.map((g) => <span key={g}><i className="dot" style={{ background: GROUP_COLOUR[g] }} />{GROUP_TITLE[g]}</span>)}
        </div>
        <small className="center" style={{ display: "block", marginTop: 6 }}>Tap a dot to open that company.</small>
      </div>

      {(info.proven.length > 0 || info.mayCollect) && (
        <div className="panel">
          <h3>Where your information is</h3>
          <div className="answer">
            {info.proven.flatMap((l) => [
              <b key={`${l.type}-n`}>{l.proven.length}</b>,
              <span key={`${l.type}-t`}>{l.proven.length === 1 ? "company has" : "companies have"} your <strong>{l.label}</strong>{" "}
                <small>({l.proven.map((p) => `${p.name}: ${p.evidence}`).join("; ")})</small></span>,
            ])}
            {info.mayCollect && [
              <b key="may-n">{info.mayCollect.count}</b>,
              <span key="may-t">{info.proven.length ? "more say" : info.mayCollect.count === 1 ? "company says" : "companies say"} in their policy they <strong>may collect</strong> your {info.mayCollect.what}</span>,
            ]}
          </div>
        </div>
      )}

      {dels.total > 0 && (
        <Link className="panel" href="/accounts?tab=delete" style={{ display: "block", color: "inherit", textDecoration: "none" }}>
          <div className="row"><div className="grow"><h3>Deletions</h3>
            <small>{dels.requested} requested · {dels.confirmed} of {dels.total} confirmed{dels.noResponse ? ` · ${dels.noResponse} no response` : ""}</small></div>›</div>
          <div className="bar" role="img" aria-label={`${deletionProgress(dels)}% of the way`}><div style={{ width: `${deletionProgress(dels)}%` }} /></div>
          {nextFollowUp && <small>{nextFollowUp.name}: follow up on {new Date(nextFollowUp.deletion!.followUpAt!).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })} if you haven&apos;t heard back.</small>}
        </Link>
      )}

      {usedGroups.map((g) => (
        <section key={g}>
          <div className="group-h"><h2>{GROUP_TITLE[g]}</h2><span className="count">{byGroup(g).length}</span></div>
          <div className="panel">{byGroup(g).map(({ a, group }) => <Row key={a.id} a={a} reason={group === "not_sure" ? "Only marketing emails found" : rowReason(a)} />)}</div>
        </section>
      ))}
    </>
  );
}

function Row({ a, reason }: { a: AccountVM; reason: string }) {
  const del = deletionLabel(a);
  const recentBreach = [...a.breaches].sort((x, y) => y.date.localeCompare(x.date))[0];
  return (
    <Link className="account plain" href={`/accounts/${a.id}`}>
      <LogoTile tile={a.tile} />
      <div className="grow">
        <h3>{a.name}</h3>
        <small>{a.category}{(del?.text || reason) ? ` · ${del ? del.text : reason}` : ""}</small>
        {(recentBreach || del?.tag) && (
          <div style={{ marginTop: 4 }}>
            {recentBreach && <Tag tone="red">Breach {recentBreach.date.slice(0, 4)}</Tag>}
            {del?.tag && <Tag tone={del.tone}>{del.tag}</Tag>}
          </div>
        )}
      </div>
      <span aria-hidden="true">›</span>
    </Link>
  );
}
