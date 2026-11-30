import { notFound } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { DATA_LABEL } from "@/lib/policy-view";
import { BackButton } from "@/components/chrome";
import { Intro, PrimaryLink } from "@/components/ui";

const EMAIL_LABEL: Record<string, string> = { name: "Your name", address: "Your address", dob: "Your date of birth", phone: "Your phone number", payment: "Your payment details" };

export default async function DataPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = (await loadAppData())!.accounts.find((x) => x.id === id);
  if (!a) notFound();
  const p = a.policy;
  return (
    <>
      <BackButton fallback={`/accounts/${a.id}`} />
      <Intro eyebrow={a.name} title="Where your data goes.">What {a.name} holds, and how we know.</Intro>

      <h2>Proven by your emails</h2>
      {a.emailEvidence.length ? (
        <div className="panel">
          {a.emailEvidence.map((e) => (
            <div className="account" key={e.type}><div className="grow"><h3>{EMAIL_LABEL[e.type] ?? e.type}</h3><small>Why we think this: {e.evidence}</small></div></div>
          ))}
        </div>
      ) : <div className="panel"><p>Nothing in your emails shows personal details for {a.name} yet. A receipt or shipping email would.</p></div>}

      <h2>Their policy says they collect</h2>
      {p?.data_collected.length ? (
        <div className="panel">
          {p.data_collected.map((d) => (
            <details key={d.type} className="account" style={{ display: "block" }}>
              <summary style={{ cursor: "pointer" }}><strong>{DATA_LABEL[d.type][0].toUpperCase() + DATA_LABEL[d.type].slice(1)}</strong></summary>
              <blockquote className="quote">“{d.quote}”</blockquote>
            </details>
          ))}
          <small>What a company says it may collect, not proof it holds yours.</small>
        </div>
      ) : <div className="panel"><p>{p ? "Their policy doesn't list what it collects." : "We haven't read their privacy policy yet."}</p></div>}

      {p?.data_stored_overseas === "yes" && (
        <div className="panel"><h3>Sent overseas</h3><p>{p.overseas_countries.length ? p.overseas_countries.join(", ") : "Countries not named"}</p>
          {p.evidence.data_stored_overseas && <blockquote className="quote">“{p.evidence.data_stored_overseas}”</blockquote>}</div>
      )}

      {a.breaches.length > 0 && (
        <div className="panel warm"><h3>Exposed in breaches</h3>
          {a.breaches.map((b) => <p key={b.name}><strong>{b.date.slice(0, 4)}:</strong> {b.dataClasses.join(", ")}</p>)}
          <small>Source: Have I Been Pwned. A company breach doesn&apos;t mean your own data was exposed.</small></div>
      )}
      <PrimaryLink href={`/accounts/${a.id}/guidance`}>Explore privacy controls</PrimaryLink>
    </>
  );
}
