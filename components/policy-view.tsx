"use client";

import { useState } from "react";
import type { PolicyPoint } from "@/lib/policy-view";
import { Quote, safeHref } from "./ui";

export function PolicyTabs({ points, company }: { points: PolicyPoint[]; company: string }) {
  const [tab, setTab] = useState<"privacy" | "terms">("privacy");
  const [open, setOpen] = useState<Set<string>>(new Set(points[0] ? [points[0].key] : []));
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "privacy"} className={tab === "privacy" ? "on" : undefined} onClick={() => setTab("privacy")}>Privacy policy</button>
        <button role="tab" aria-selected={tab === "terms"} className={tab === "terms" ? "on" : undefined} onClick={() => setTab("terms")}>Terms of service</button>
      </div>
      {tab === "terms" ? (
        <div className="panel"><h3>Not analysed yet</h3><p>We read {company}&apos;s privacy policy, where storage, sharing and deletion are covered. Terms of service summaries are coming later.</p></div>
      ) : (
        <>
          <h2>The essentials</h2>
          {points.map((p) => {
            const isOpen = open.has(p.key);
            return (
              <div className="panel" key={p.key}>
                <button className="plain row full" aria-expanded={isOpen} onClick={() => toggle(p.key)}>
                  <div className="grow">
                    <h3>{p.title} {p.tone === "caution" && <span className="tag amber">Review</span>}{p.tone === "good" && <span className="tag green">Good</span>}</h3>
                    <small>{p.summary}</small>
                  </div>
                  <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
                </button>
                {isOpen && (
                  <>
                    <div className="divider" />
                    <h3>What this means for you</h3>
                    <p>{p.meaning}</p>
                    {p.quotes.length > 0
                      ? p.quotes.map((q, i) => <Quote key={i} label={i === 0 ? "Why we think this (from their policy)" : ""}>{q}</Quote>)
                      : <small>Their policy doesn&apos;t cover this, so there&apos;s no quote.</small>}
                    {p.actions.length > 0 && (
                      <div className="panel mint">
                        <h3>What you can do</h3>
                        <ul>{p.actions.map((c, i) => <li key={i}>{c.how}{safeHref(c.url) && <> · <a href={safeHref(c.url)} target="_blank" rel="noopener noreferrer">Open ↗</a></>}</li>)}</ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
