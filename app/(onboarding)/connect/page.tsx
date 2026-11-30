import Link from "next/link";
import { redirect } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { appUrl } from "@/lib/config";
import { formatDateAU } from "@/lib/policy-view";
import { BackButton } from "@/components/chrome";
import { Intro, Section, Tag } from "@/components/ui";
import { AddAddress } from "./add-address";

const CONNECT_ERRORS: Record<string, string> = {
  cancelled: "Gmail connection cancelled. Nothing was read.",
  failed: "We couldn't connect Gmail. Try again, and choose the account you signed up with.",
};

export default async function Connect({ searchParams }: { searchParams: Promise<{ connect?: string }> }) {
  const data = await loadAppData();
  if (!data) redirect(appUrl("/login?next=/connect"));
  const { connect } = await searchParams;

  return (
    <>
      <BackButton fallback="/footprint" />
      <Intro eyebrow="Get started" title="Connect your email.">
        Find accounts linked to your inbox. We read it once, then cancel our access.
      </Intro>
      {connect && <p role="alert" className="error">{CONNECT_ERRORS[connect] ?? "Something went wrong. Try again."}</p>}

      <div className="panel">
        <div className="account">
          <span className="sectionicon"><span aria-hidden="true">G</span></span>
          <div className="grow"><h3>Gmail</h3><small>Read-only, one-time access through Google</small></div>
        </div>
        {/* A plain link: this goes through Google's sign-in, not a page in the app. */}
        <a className="primary" href="/api/mailboxes/google/start">Connect Gmail →</a>
        <div className="account">
          <span className="sectionicon"><span aria-hidden="true">O</span></span>
          <div className="grow"><h3>Outlook</h3><small>Coming soon</small></div>
          <Tag>Soon</Tag>
        </div>
      </div>

      {data.mailboxes.length > 0 && (
        <>
          <h2>Your addresses</h2>
          <div className="panel">
            {data.mailboxes.map((m) => (
              <div className="account" key={m.id}>
                <div className="grow">
                  <h3>{m.email}</h3>
                  <small>
                    {m.scanEnabled
                      ? `Gmail · ${m.lastScanAt ? `last scanned ${formatDateAU(m.lastScanAt)}` : "not scanned yet"}`
                      : m.verified ? "Watched for breaches" : "Not verified yet"}
                  </small>
                </div>
                {m.scanEnabled ? <a className="link" href="/api/mailboxes/google/start">Scan again</a> : m.verified ? <Tag tone="green">Verified</Tag> : null}
              </div>
            ))}
          </div>
        </>
      )}

      <AddAddress />

      <div className="panel mint">
        <Section icon="shield" title="Your privacy comes first"
          desc="We never ask for your email password. Your emails are read in memory to spot accounts and are never stored, and our access is cancelled as soon as the scan finishes." />
      </div>
      {data.accounts.length > 0 && <Link className="link full center" href="/footprint">View my footprint ›</Link>}
    </>
  );
}
