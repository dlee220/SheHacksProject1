"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { patchAccount } from "./account-list";

export function DecisionSelect({ id, value }: { id: string; value: "keep" | "later" | "delete" }) {
  const router = useRouter();
  const [v, setV] = useState(value);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <label htmlFor="decision">What do you want to do with this account?</label>
      <select id="decision" value={v} onChange={async (e) => {
        const next = e.target.value as typeof value; const prev = v; setV(next); setErr(null);
        const fail = await patchAccount(id, { decision: next });
        if (fail) { setV(prev); setErr(fail); } else router.refresh();
      }}>
        <option value="keep">Keep account</option>
        <option value="later">Decide later</option>
        <option value="delete">Plan to delete it</option>
      </select>
      <small>This is your plan. Nothing changes at the company until you act.</small>
      {err && <p className="error" role="alert">{err}</p>}
    </>
  );
}

/** "We're not sure you have an account here": I have an account / Not mine. */
export function NotSure({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const answer = async (a: "mine" | "not_mine") => {
    setBusy(true); setErr(null);
    const fail = await patchAccount(id, { answer: a });
    if (fail) { setErr(fail); setBusy(false); return; }
    if (a === "not_mine") router.push("/footprint"); else router.refresh();
  };
  return (
    <div className="panel warm">
      <h3>We&apos;re not sure you have an account here</h3>
      <p>We only found marketing or one-off emails from {name}. Do you have an account with them?</p>
      <div className="grid">
        <button className="secondary" disabled={busy} onClick={() => answer("mine")}>I have an account</button>
        <button className="secondary" disabled={busy} onClick={() => answer("not_mine")}>Not mine</button>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
