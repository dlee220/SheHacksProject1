"use client";

import { useState } from "react";
import type { AlertVM, AlertType } from "@/lib/alerts";
import { EventCard } from "./alerts";

export function RadarList({ items, types }: { items: { e: AlertVM; tile: { label: string; colour: string }; reviewed: boolean }[]; types: AlertType[] }) {
  const [filter, setFilter] = useState<"All" | AlertType>("All");
  const shown = items.filter((i) => filter === "All" || i.e.type === filter);
  return (
    <>
      <div className="tabs" role="tablist">
        {(["All", ...types] as const).map((t) => (
          <button key={t} role="tab" aria-selected={filter === t} className={filter === t ? "on" : undefined} onClick={() => setFilter(t)}>{t}</button>
        ))}
      </div>
      {shown.length ? shown.map((i) => <EventCard key={i.e.key} {...i} />) : <div className="panel">Nothing here right now.</div>}
    </>
  );
}
