"use client";

import { useState } from "react";
import Link from "next/link";
import type { AlertVM, AlertType } from "@/lib/alerts";
import { EventCard } from "./alerts";
import { LogoTile, Tag } from "./ui";

type Item = { e: AlertVM; tile: { label: string; colour: string }; reviewed: boolean };

/** Radar: "New" (breaches, policy changes) first, then "Worth reviewing", with ad-tracking reviews combined. */
export function RadarList({ items, types }: { items: Item[]; types: AlertType[] }) {
  const [filter, setFilter] = useState<"All" | AlertType>("All");
  const shown = items.filter((i) => filter === "All" || i.e.type === filter);
  const fresh = shown.filter((i) => i.e.type !== "Recommended reviews");
  const reviews = shown.filter((i) => i.e.type === "Recommended reviews");
  const ads = reviews.filter((i) => i.e.key.endsWith(":ads"));
  const otherReviews = ads.length >= 2 ? reviews.filter((i) => !i.e.key.endsWith(":ads")) : reviews;

  return (
    <>
      <div className="tabs" role="tablist">
        {(["All", ...types] as const).map((t) => (
          <button key={t} role="tab" aria-selected={filter === t} className={filter === t ? "on" : undefined} onClick={() => setFilter(t)}>
            {t === "Recommended reviews" ? "Reviews" : t}
          </button>
        ))}
      </div>
      {fresh.length > 0 && <><h2>New</h2>{fresh.map((i) => <EventCard key={i.e.key} {...i} />)}</>}
      {(ads.length >= 2 || otherReviews.length > 0) && <h2>Worth reviewing</h2>}
      {ads.length >= 2 && (
        <details className="panel plain full" style={{ padding: 15 }}>
          <summary style={{ cursor: "pointer", listStyle: "none" }}>
            <div className="row">
              <div className="tiles">{ads.map((i) => <LogoTile key={i.e.key} tile={i.tile} />)}</div>
              <div className="grow" style={{ marginLeft: 12 }}><h3>{ads.length} companies share your data for ads</h3><small>Each policy offers a way to limit it</small></div>
              <span aria-hidden="true">+</span>
            </div>
            <p>{ads.map((i) => i.e.company).join(", ")}. Turn off personalised ads in each one&apos;s settings.</p>
            <Tag>Worth reviewing</Tag>{ads.every((i) => i.reviewed) && <Tag tone="green">Reviewed</Tag>}
          </summary>
          <div className="divider" />
          {ads.map((i) => (
            <Link key={i.e.key} className="account plain" href={`/radar/${encodeURIComponent(i.e.key)}`}>
              <LogoTile tile={i.tile} /><div className="grow"><h3>{i.e.company}</h3><small>{i.e.check}</small></div>
              {i.reviewed ? <Tag tone="green">Reviewed</Tag> : <span aria-hidden="true">›</span>}
            </Link>
          ))}
        </details>
      )}
      {otherReviews.map((i) => <EventCard key={i.e.key} {...i} />)}
      {!shown.length && <div className="panel">Nothing here right now.</div>}
    </>
  );
}
