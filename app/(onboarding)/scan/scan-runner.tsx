"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Intro, Radar, PrimaryLink } from "@/components/ui";

type Result = { messagesScanned: number; confirmed: number; potential: number; accessRevoked: boolean };

/** Runs the one-time scan as soon as the page opens (Gmail access lasts about an hour). */
export function ScanRunner({ mailboxId, email }: { mailboxId: string; email: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<{ text: string; reconnect: boolean } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // run once, even if React mounts twice in development
    started.current = true;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mailboxId }) })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (res.ok) setResult(body as Result);
        else setError({ text: body.error ?? `Scan failed (HTTP ${res.status})`, reconnect: Boolean(body.reconnect) });
      })
      .catch(() => setError({ text: "The connection dropped during the scan.", reconnect: true }))
      .finally(() => clearInterval(tick));
    return () => clearInterval(tick);
  }, [mailboxId]);

  const found = result ? result.confirmed + result.potential : 0;
  return (
    <>
      <Intro eyebrow="01 / Discover" title={result ? "Your digital world, revealed." : error ? "The scan didn't finish." : "Finding your digital world."}>
        {result ? `We checked ${email}.` : `Looking for accounts linked to ${email}.`}
      </Intro>
      <Radar big={result ? String(found) : error ? "!" : "…"} small={result ? "companies" : error ? "stopped" : "discovering"} animate={!result && !error} id="scan" />

      {!result && !error && (
        <div className="panel" role="status" aria-live="polite">
          <h3>Scanning your inbox</h3>
          <div className="bar indeterminate"><div /></div>
          <small>Spotting sign-ups, receipts and account emails… {seconds > 3 ? `${seconds}s` : ""}</small>
          {seconds > 30 && <p className="muted">Big inboxes can take a couple of minutes. Keep this page open.</p>}
        </div>
      )}

      {result && (
        <>
          <div className="panel">
            <h3>Your scan is complete</h3>
            <div className="bar"><div style={{ width: "100%" }} /></div>
            <small>{result.messagesScanned.toLocaleString("en-AU")} emails checked</small>
          </div>
          <div className="grid">
            <div className="panel metric"><b>{result.confirmed}</b><small>Accounts found</small></div>
            <div className="panel metric"><b>{result.potential}</b><small>Possible accounts</small></div>
          </div>
          <div className="panel mint" role="status">
            <h3>{result.accessRevoked ? "Access to your inbox has been cancelled ✓" : "Scan finished"}</h3>
            <small>{result.accessRevoked ? "We used it once and handed it back to Google. Your emails were never stored." : "Your access key expires within the hour. Your emails were never stored."}</small>
          </div>
          <PrimaryLink href="/footprint">View my footprint</PrimaryLink>
        </>
      )}

      {error && (
        <>
          <div className="panel warm" role="alert"><h3>What happened</h3><p>{error.text}</p></div>
          {error.reconnect && <a className="primary" href="/api/mailboxes/google/start">Connect Gmail again →</a>}
          <Link className="link full center" href="/connect">Back to email connections</Link>
        </>
      )}
    </>
  );
}
