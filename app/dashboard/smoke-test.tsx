"use client";

import { useState } from "react";

type Mailbox = {
  id: string;
  email: string;
  verified_via: string | null;
  verified_at: string | null;
  scan_enabled: boolean;
  last_scan_at: string | null;
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" }) : "never";

export function SmokeTest({ mailboxes }: { mailboxes: Mailbox[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [output, setOutput] = useState<string>("");

  async function call(label: string, url: string, init?: RequestInit) {
    setBusy(label);
    setOutput(`${label}…`);
    const started = Date.now();
    try {
      const res = await fetch(url, init);
      const body = await res.json().catch(() => ({ error: `Non-JSON response (HTTP ${res.status})` }));
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      setOutput(`${label}: HTTP ${res.status} in ${secs}s\n\n${JSON.stringify(body, null, 2)}`);
    } catch (e) {
      setOutput(`${label} failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  /** Runs policy analysis in rounds (each round stops before Vercel's time limit) until done. */
  async function analysePolicies() {
    setBusy("policies");
    const all: unknown[] = [];
    const started = Date.now();
    try {
      for (let round = 1; round <= 10; round++) {
        setOutput(`Analysing privacy policies… round ${round} (each policy takes about 30–90 seconds)`);
        const res = await fetch("/api/policies/analyse", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        const body = await res.json().catch(() => ({ error: `Non-JSON response (HTTP ${res.status})` }));
        if (!res.ok) { setOutput(`Analyse privacy policies: HTTP ${res.status}\n\n${JSON.stringify(body, null, 2)}`); return; }
        all.push(...body.results);
        if (!body.remaining) break;
      }
      const secs = ((Date.now() - started) / 1000).toFixed(0);
      setOutput(`Analyse privacy policies: done in ${secs}s\n\n${JSON.stringify(all, null, 2)}\n\nClick "Show dashboard data" to see the full analyses under "policies".`);
    } catch (e) {
      setOutput(`Analyse privacy policies failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  const post = (body: object): RequestInit => ({
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  return (
    <>
      <h2>Your addresses</h2>
      <ul className="plain">
        {mailboxes.map((m) => (
          <li key={m.id} className="stack">
            <span>
              <strong>{m.email}</strong>
              <br />
              <span className="muted">
                {m.verified_at ? `Verified (${m.verified_via})` : "Not verified"} ·{" "}
                {m.scan_enabled ? `Gmail · last scan: ${fmt(m.last_scan_at)}` : "Breach monitoring only"}
              </span>
            </span>
            {m.scan_enabled && (
              <button type="button" disabled={!!busy} onClick={() => call(`Scan ${m.email}`, "/api/scan", post({ mailboxId: m.id }))}>
                Scan this inbox
              </button>
            )}
          </li>
        ))}
      </ul>

      <a className="button" href="/api/mailboxes/google/start">Connect a Gmail account</a>
      <button type="button" disabled={!!busy} onClick={() => call("Check breaches", "/api/breaches", { method: "POST" })}>
        Check breaches
      </button>
      <button type="button" disabled={!!busy} onClick={analysePolicies}>
        Analyse privacy policies
      </button>
      <button type="button" className="secondary" disabled={!!busy} onClick={() => call("Dashboard data", "/api/dashboard")}>
        Show dashboard data
      </button>

      {output && <pre aria-live="polite">{output}</pre>}
    </>
  );
}
