"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Add a non-Gmail address: we email it a 6-digit code, then watch it for breaches. */
export function AddAddress() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [mailboxId, setMailboxId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function post(url: string, body: object) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Something went wrong");
    return json;
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await post("/api/mailboxes/email", { email });
      if (r.alreadyVerified) { setMsg({ ok: true, text: "That address is already verified." }); router.refresh(); }
      else { setMailboxId(r.mailboxId); setMsg({ ok: true, text: `We sent a 6-digit code to ${email}.` }); }
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
    setBusy(false);
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await post("/api/mailboxes/email/confirm", { mailboxId, code });
      setMsg({ ok: true, text: "Address verified. We'll watch it for breaches." });
      setMailboxId(null); setEmail(""); setCode(""); setOpen(false);
      router.refresh();
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
    setBusy(false);
  }

  if (!open) {
    return (
      <>
        <button className="link" onClick={() => setOpen(true)}>+ Add another address to watch for breaches</button>
        {msg && <p className={msg.ok ? "notice" : "error"} role="status">{msg.text}</p>}
      </>
    );
  }

  return (
    <div className="panel">
      <h3>Watch another address</h3>
      <small>Other addresses aren&apos;t scanned. We check them against known breaches once you prove they&apos;re yours.</small>
      {!mailboxId ? (
        <form onSubmit={sendCode}>
          <label htmlFor="addr">Email address</label>
          <input id="addr" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          <button className="secondary full" type="submit" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
        </form>
      ) : (
        <form onSubmit={confirm}>
          <label htmlFor="code">6-digit code</label>
          <input id="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" />
          <button className="secondary full" type="submit" disabled={busy}>{busy ? "Checking…" : "Verify address"}</button>
        </form>
      )}
      {msg && <p className={msg.ok ? "notice" : "error"} role="status">{msg.text}</p>}
      <button className="link" onClick={() => { setOpen(false); setMailboxId(null); setMsg(null); }}>Cancel</button>
    </div>
  );
}
