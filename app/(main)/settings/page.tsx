import Link from "next/link";
import { loadAppData } from "@/lib/app-data";
import { APP_NAME } from "@/lib/config";
import { formatDateAU } from "@/lib/policy-view";
import { Icon, Intro, Section, Tag } from "@/components/ui";

export const metadata = { title: `Settings · ${APP_NAME}` };

export default async function Settings() {
  const data = (await loadAppData())!;
  const watching = data.accounts.filter((a) => a.monitored).length;
  return (
    <>
      <Intro eyebrow="Settings" title={`Your ${APP_NAME}.`}>Your sign-in, connected email and what we keep.</Intro>

      {/* POST, so a link preview or prefetch can never sign someone out. */}
      <form action={data.demo ? "/demo/exit" : "/auth/sign-out"} method="post" className="panel row">
        <span className="sectionicon"><Icon name="user" /></span>
        <div className="grow"><small>{data.demo ? "Demo account" : "Signed in as"}</small><h3 style={{ overflowWrap: "anywhere" }}>{data.userEmail}</h3></div>
        <button type="submit" className="secondary">{data.demo ? "Exit demo" : "Sign out"}</button>
      </form>

      <h2>Email connections</h2>
      <div className="panel">
        {data.mailboxes.map((m) => (
          <div className="account" key={m.id}>
            <div className="grow">
              <h3 style={{ overflowWrap: "anywhere" }}>{m.email}</h3>
              <small>{m.scanEnabled ? `Gmail · ${m.lastScanAt ? `last scanned ${formatDateAU(m.lastScanAt)}` : "not scanned yet"}` : m.verified ? "Watched for breaches" : "Not verified yet"}</small>
            </div>
            {m.verified && <Tag tone="green">Verified</Tag>}
          </div>
        ))}
        {!data.mailboxes.length && <p>No addresses yet.</p>}
        <Link className="link" href="/connect">Manage email connections ›</Link>
      </div>

      <h2>Your preferences</h2>
      <Link className="panel plain account full" href="/accounts" style={{ padding: 15 }}>
        <div className="grow"><h3>Watching {watching} of {data.accounts.length} companies</h3><small>Choose which companies appear on your Radar.</small></div>›
      </Link>

      <h2>What {APP_NAME} stores</h2>
      <div className="panel">
        <Section icon="data" title="What we keep" desc="Company names, short email labels like “Shipping notice, 3 Oct 2026”, dates, risk scores and your choices (watch, keep or delete, reviewed alerts)." />
        <div className="divider" />
        <Section icon="shield" title="What we never keep" desc="Your emails, subject lines or passwords. Gmail access is used once for a scan and then cancelled." />
        <div className="divider" />
        <Section icon="file" title="Shared, public information" desc="Privacy policy summaries and breach records are public information, shared across all users." />
      </div>
      <p className="muted">{APP_NAME} is a prototype. Questions about your data? Ask the team.</p>
    </>
  );
}
