"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DEMO_NOTE, inDemoBrowser } from "@/lib/demo";
import type { DeletionStage } from "@/lib/deletion";
import { safeHref } from "./ui";

interface Props {
  accountId: string;
  company: string;
  stage: DeletionStage;
  sentAt: string | null;
  followUpAt: string | null;
  route: { method: "self_serve" | "form" | "email" | "not_stated"; text: string; url: string | null; email: string | null };
  requestMailto: string | null;
  followUpMailto: string | null;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Planned → Request sent → Waiting for their reply → Confirmed deleted. */
export function DeletionTracker(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const method = p.route.method === "not_stated" ? "form" : p.route.method;

  async function act(action: "sent" | "deleted" | "no_response" | "reset") {
    if (inDemoBrowser()) { setErr(DEMO_NOTE); return; }
    setBusy(true); setErr(null);
    const res = await fetch("/api/deletion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: p.accountId, action, method }) });
    if (!res.ok) setErr((await res.json().catch(() => ({}))).error ?? "Couldn't save that");
    else router.refresh();
    setBusy(false);
  }

  const sent = ["waiting", "overdue", "no_response", "confirmed"].includes(p.stage) && p.sentAt;
  const step = (cls: string, n: string, title: string, sub: string) => (
    <li className={cls}><span className="stepnum">{n}</span><div><strong>{title}</strong><small>{sub}</small></div></li>
  );

  return (
    <div className="panel">
      <ul className="steps" aria-label={`Deleting your ${p.company} account`}>
        {step("done", "✓", "Planned", "You chose to delete this account.")}
        {step(sent ? "done" : p.stage === "planned" ? "now" : "", sent ? "✓" : "2", "Request sent",
          sent ? `${p.route.email && method === "email" ? `By email to ${p.route.email} · ` : ""}${fmt(p.sentAt)}` : p.route.text)}
        {p.stage === "no_response"
          ? step("now", "!", "No response", `Nothing since ${fmt(p.sentAt)}.`)
          : step(p.stage === "waiting" || p.stage === "overdue" ? "now" : p.stage === "confirmed" ? "done" : "",
              p.stage === "confirmed" ? "✓" : "3", "Waiting for their reply",
              p.stage === "overdue" ? `It's been 30 days (since ${fmt(p.sentAt)}). Time to follow up.`
              : p.followUpAt ? `Follow up on ${fmt(p.followUpAt)} if you haven't heard back.` : "They should respond within about 30 days.")}
        {step(p.stage === "confirmed" ? "done" : "", p.stage === "confirmed" ? "✓" : "4", "Confirmed deleted",
          p.stage === "confirmed" ? "Done. Well done." : "Mark this when they confirm.")}
      </ul>

      {p.stage === "planned" && (
        <>
          {p.requestMailto && <a className="secondary full center" href={p.requestMailto}>Email {p.route.email} from your email app</a>}
          {safeHref(p.route.url) && <a className="secondary full center" href={safeHref(p.route.url)} target="_blank" rel="noopener noreferrer">Open their deletion page ↗</a>}
          <div className="grid" style={{ marginTop: 8 }}>
            <button className="secondary" disabled={busy} onClick={() => act("sent")}>I&apos;ve sent my request</button>
            <button className="secondary" disabled={busy} onClick={() => act("deleted")}>I deleted it myself</button>
          </div>
        </>
      )}
      {(p.stage === "waiting" || p.stage === "overdue") && (
        <>
          <div className="grid">
            <button className="secondary" disabled={busy} onClick={() => act("deleted")}>They confirmed it</button>
            {p.followUpMailto
              ? <a className="secondary center" href={p.followUpMailto}>Send a follow-up</a>
              : <button className="secondary" disabled>Follow up in their settings</button>}
          </div>
        </>
      )}
      {p.stage === "no_response" && (
        <>
          <p>If a company doesn&apos;t respond, you can complain to the privacy regulator.</p>
          <a className="secondary full center" href="https://www.oaic.gov.au/privacy/privacy-complaints" target="_blank" rel="noopener noreferrer">How to make a privacy complaint (OAIC) ↗</a>
          <button className="link" disabled={busy} onClick={() => act("deleted")}>They confirmed it after all</button>
        </>
      )}
      {p.stage !== "planned" && (
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          {(p.stage === "waiting" || p.stage === "overdue") && <button className="link" disabled={busy} onClick={() => act("no_response")}>No reply? Mark as no response</button>}
          <button className="link" disabled={busy} onClick={() => act("reset")}>{p.stage === "confirmed" ? "Undo" : "Start again"}</button>
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      <small style={{ display: "block" }}>You send requests yourself. {p.company} hears nothing from us.</small>
    </div>
  );
}
