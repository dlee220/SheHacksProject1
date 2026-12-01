"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEMO_NOTE, inDemoBrowser } from "@/lib/demo";
import type { AlertVM } from "@/lib/alerts";
import { LogoTile, Tag, safeHref } from "./ui";

const toneFor = (p: AlertVM["priority"]) => (p === "Urgent" ? "red" : p === "Important" ? "amber" : "");

export function EventCard({ e, tile, reviewed }: { e: AlertVM; tile: { label: string; colour: string }; reviewed: boolean }) {
  return (
    <Link className="panel plain full" style={{ padding: 15 }} href={`/radar/${encodeURIComponent(e.key)}`}>
      <div className="row"><LogoTile tile={tile} /><div className="grow"><h3>{e.title}</h3><small>{e.company} · {e.type}</small></div>›</div>
      <p>{e.desc}</p>
      <Tag tone={toneFor(e.priority)}>{e.priority}</Tag>{reviewed && <Tag tone="green">Reviewed</Tag>}
    </Link>
  );
}

export function ReviewButton({ alertKey, reviewed }: { alertKey: string; reviewed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button className="primary" disabled={busy} onClick={async () => {
        if (inDemoBrowser()) { setErr(DEMO_NOTE); return; }
        setBusy(true); setErr(null);
        const res = await fetch("/api/alerts/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: alertKey, reviewed: !reviewed }) });
        if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? "Couldn't save that"); setBusy(false); return; }
        if (!reviewed) router.push("/radar"); else { router.refresh(); setBusy(false); }
      }}>{reviewed ? "Reviewed ✓ (tap to undo)" : "Mark as reviewed →"}</button>
      {err && <p className="error" role="alert">{err}</p>}
    </>
  );
}

/** A to-do list whose ticks are remembered on this device only (a convenience, not account data). */
export function Checklist({ id, items }: { id: string; items: { text: string; url: string | null; quote: string | null }[] }) {
  const storeKey = `optaway-checks:${id}`;
  const [done, setDone] = useState<Set<number>>(new Set());
  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(storeKey) ?? "[]"))); } catch { /* storage unavailable */ }
  }, [storeKey]);
  const flip = (i: number) => setDone((s) => {
    const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i);
    try { localStorage.setItem(storeKey, JSON.stringify([...n])); } catch { /* storage unavailable */ }
    return n;
  });
  return (
    <>
      {items.map((s, i) => (
        <div className="account" key={i} style={{ alignItems: "flex-start" }}>
          <input type="checkbox" id={`${id}-${i}`} checked={done.has(i)} onChange={() => flip(i)} style={{ marginTop: 2 }} />
          <div className="grow">
            <label htmlFor={`${id}-${i}`}>{s.text}</label>
            {safeHref(s.url) && <> · <a href={safeHref(s.url)} target="_blank" rel="noopener noreferrer">Open ↗</a></>}
            {s.quote && <details><summary className="muted" style={{ cursor: "pointer" }}>From their policy</summary><blockquote className="quote">“{s.quote}”</blockquote></details>}
          </div>
        </div>
      ))}
    </>
  );
}
