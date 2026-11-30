"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AccountVM } from "@/lib/app-types";
import { LogoTile, RiskTag, Tag } from "./ui";

export type ListAccount = Pick<AccountVM, "id" | "name" | "category" | "tile" | "risk" | "monitored" | "decision" | "status"> & { hasUpdate: boolean };

/** Save one account change (monitoring, decision, mine/not mine), then refresh the page data. */
export async function patchAccount(id: string, body: object): Promise<string | null> {
  const res = await fetch(`/api/accounts/${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  if (res.ok) return null;
  return (await res.json().catch(() => ({}))).error ?? "Couldn't save that";
}

export function MonitorToggle({ id, name, on }: { id: string; name: string; on: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(on);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button className={`toggle ${value ? "on" : ""}`} role="switch" aria-checked={value} aria-label={`Watch ${name} on the Radar`}
        onClick={async () => {
          const next = !value; setValue(next); setErr(null);
          const e = await patchAccount(id, { monitored: next });
          if (e) { setValue(!next); setErr(e); } else router.refresh();
        }} />
      {err && <span className="error sr-only" role="alert">{err}</span>}
    </>
  );
}

export function AccountList({ accounts, categories, manage = false }: { accounts: ListAccount[]; categories: string[]; manage?: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [filter, setFilter] = useState<"All" | "Watching" | "To delete">("All");
  const matches = accounts.filter((a) =>
    (category === "All" || a.category === category) &&
    a.name.toLowerCase().includes(query.toLowerCase()) &&
    (!manage || filter === "All" || (filter === "Watching" && a.monitored) || (filter === "To delete" && a.decision === "delete")));

  return (
    <>
      <input aria-label="Search your accounts" placeholder="Search your accounts" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
        {["All", ...categories].map((c) => <option key={c}>{c}</option>)}
      </select>
      {manage && (
        <div className="tabs" role="tablist">
          {(["All", "Watching", "To delete"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={filter === t} className={filter === t ? "on" : undefined} onClick={() => setFilter(t)}>{t}</button>
          ))}
        </div>
      )}
      <div className="panel">
        {matches.map((a) => (
          <div className="account" key={a.id}>
            <Link className="plain" href={`/accounts/${a.id}`} tabIndex={-1}><LogoTile tile={a.tile} /></Link>
            <Link className="plain grow" href={`/accounts/${a.id}`}>
              <h3>{a.name}</h3>
              <small>{a.category}{a.decision === "delete" ? " · Deletion planned" : ""}</small>
              <div style={{ marginTop: 4 }}>
                <RiskTag level={a.risk.level} />
                {a.status === "potential" && <Tag>Not sure</Tag>}
                {a.hasUpdate && <Tag tone="amber">New update</Tag>}
              </div>
            </Link>
            {manage ? <MonitorToggle id={a.id} name={a.name} on={a.monitored} /> : <span aria-hidden="true">›</span>}
          </div>
        ))}
        {!matches.length && <p>{accounts.length ? "No matching accounts." : "No accounts yet. Connect your email to find them."}</p>}
      </div>
    </>
  );
}
