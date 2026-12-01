import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAppData, openAlerts } from "@/lib/app-data";
import { adviceFor, VERDICT_LABEL } from "@/lib/advice";
import { deletionMailto, deletionStage, followUpMailto } from "@/lib/deletion";
import { DeletionTracker } from "@/components/deletion-tracker";
import { KIND_LABEL, type MessageKind } from "@/lib/detect";
import { formatDateAU } from "@/lib/policy-view";
import { BackButton } from "@/components/chrome";
import { Icon, LogoTile, RiskTag, Tag } from "@/components/ui";
import { MonitorToggle } from "@/components/account-list";
import { DecisionSelect, NotSure } from "@/components/account-controls";

export default async function AccountHub({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = (await loadAppData())!;
  const a = data.accounts.find((x) => x.id === id);
  if (!a) notFound();
  const alert = openAlerts(data).find((e) => e.accountId === a.id);
  const advice = adviceFor(a);
  const stage = deletionStage(a);
  const tone = advice.verdict === "consider_deleting" ? "red" : advice.verdict === "tighten" ? "amber" : advice.verdict === "low_concern" ? "green" : "";

  return (
    <>
      <BackButton fallback="/footprint" />
      <div className="row" style={{ margin: "18px 0" }}>
        <LogoTile tile={a.tile} />
        <div className="grow"><h1 style={{ margin: 0 }}>{a.name}</h1><small>{a.category} · {a.domain}</small></div>
        <Tag tone={a.monitored ? "green" : ""}>{a.monitored ? "Watching" : "Not watching"}</Tag>
      </div>

      {a.status === "potential" && <NotSure id={a.id} name={a.name} />}

      {alert && (
        <div className="panel warm">
          <h3>{alert.title} <Tag tone={alert.priority === "Urgent" ? "red" : "amber"}>{alert.priority}</Tag></h3>
          <p>{alert.desc}</p>
          <Link className="link" href={`/radar/${encodeURIComponent(alert.key)}`}>See what this means ›</Link>
        </div>
      )}

      {/* The risk view: the one bold element. */}
      <div className="panel" style={{ borderLeft: `5px solid ${tone === "red" ? "#a4493c" : tone === "amber" ? "#c98a2e" : tone === "green" ? "#286e5b" : "#a9cad9"}` }}>
        <div className="row"><div className="grow"><small>Our suggestion</small><h2 style={{ margin: "2px 0 4px" }}>{VERDICT_LABEL[advice.verdict]}</h2></div><RiskTag level={a.risk.level} /></div>
        <p>{advice.headline}</p>
        {advice.reasons.slice(0, 3).map((r, i) => (
          <div key={i} style={{ marginTop: 8 }}>
            <div className="row" style={{ alignItems: "flex-start" }}><span className="stepnum">{i + 1}</span><span>{r.text}</span></div>
            {r.evidence && (r.evidence.kind === "quote"
              ? <blockquote className="quote">“{r.evidence.text}”</blockquote>
              : <small style={{ marginLeft: 33, display: "block" }}>Why we think this: {r.evidence.text}</small>)}
          </div>
        ))}
        <Link className="link" href={`/accounts/${a.id}/guidance`}>{advice.verdict === "consider_deleting" ? "How to delete it ›" : "What you can do ›"}</Link>
        <small style={{ display: "block" }}>A suggestion to help you decide. You make the call.</small>
      </div>

      {stage !== "none" && (
        <>
          <h2>Deleting your account</h2>
          <DeletionTracker accountId={a.id} company={a.name} stage={stage} sentAt={a.deletion?.sentAt ?? null} followUpAt={a.deletion?.followUpAt ?? null}
            route={advice.deletion}
            requestMailto={advice.deletion.email ? deletionMailto(a.name, advice.deletion.email) : null}
            followUpMailto={advice.deletion.email ? followUpMailto(a.name, advice.deletion.email, a.deletion?.sentAt ?? null) : null} />
        </>
      )}

      <h2>Explore your privacy</h2>
      <div className="panel">
        {([
          ["file", "Terms & privacy policy", a.policy ? `The important parts, simplified · checked ${formatDateAU(a.policyCheckedAt)}` : "Not analysed yet", "policy"],
          ["news", "Recent updates & news", "Breaches, policy changes and reviews", "updates"],
          ["data", "Your data", "What they hold, and how we know", "data"],
          ["shield", "Privacy settings & guidance", "Settings you can change, and how to leave", "guidance"],
        ] as const).map(([icon, title, desc, path]) => (
          <Link key={path} className="plain account full" href={`/accounts/${a.id}/${path}`}>
            <span className="sectionicon"><Icon name={icon} /></span>
            <div className="grow"><h3>{title}</h3><small>{desc}</small></div>›
          </Link>
        ))}
      </div>

      {advice.steps.length > 0 && (
        <div className="panel mint">
          <h3>Recommended steps</h3>
          <ul>{advice.steps.slice(0, 2).map((s, i) => <li key={i}>{s.text}</li>)}</ul>
          <Link className="link" href={`/accounts/${a.id}/guidance`}>View all recommendations ›</Link>
        </div>
      )}

      <h2>Your account preferences</h2>
      <div className="panel">
        <DecisionSelect id={a.id} value={a.decision} />
        <div className="row account">
          <div className="grow"><h3>Keep me updated</h3><small>Show {a.name}&apos;s breaches and policy changes on my Radar.</small></div>
          <MonitorToggle id={a.id} name={a.name} on={a.monitored} />
        </div>
        {a.decision === "delete" && <Link className="link" href={`/accounts/${a.id}/guidance`}>View deletion guidance ›</Link>}
      </div>

      <details className="panel">
        <summary className="link" style={{ cursor: "pointer" }}>Why was this account found?</summary>
        <p>
          {a.emailCount} {a.emailCount === 1 ? "email" : "emails"} from {a.domain}
          {a.firstSeen ? `, first ${formatDateAU(a.firstSeen)}` : ""}{a.lastSeen && a.lastSeen !== a.firstSeen ? `, latest ${formatDateAU(a.lastSeen)}` : ""}.
        </p>
        <p className="muted">Email types: {a.signals.map((s) => KIND_LABEL[s as MessageKind] ?? s).join(", ") || "none"}.
          {a.status === "confirmed" ? " These show you have an account." : " Marketing emails alone don't prove an account."}</p>
        <small>We keep only these labels, never the emails themselves.</small>
      </details>
    </>
  );
}
