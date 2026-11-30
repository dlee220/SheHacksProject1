import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { formatDateAU, policyPoints } from "@/lib/policy-view";
import { BackButton } from "@/components/chrome";
import { Intro, PrimaryLink, safeHref } from "@/components/ui";
import { PolicyTabs } from "@/components/policy-view";

const NOT_READ: Record<string, string> = {
  policy_not_found: "We couldn't find their privacy policy.",
  needs_browser: "Their policy page needs a full browser to load, so we couldn't read it yet.",
  analysis_failed: "We tried to read their policy but couldn't summarise it reliably.",
};

export default async function PolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = (await loadAppData())!.accounts.find((x) => x.id === id);
  if (!a) notFound();
  const p = a.policy;
  return (
    <>
      <BackButton fallback={`/accounts/${a.id}`} />
      <Intro eyebrow={a.name} title="Clarity, not fine print.">
        {p ? <>From {a.name}&apos;s privacy policy{p.policy_last_updated ? ` (updated ${formatDateAU(p.policy_last_updated)})` : ""}, checked {formatDateAU(a.policyCheckedAt)}.</> : "Plain-language answers, each with the exact quote."}
      </Intro>
      {p ? (
        <>
          {safeHref(p.policy_url) && <a className="link" href={safeHref(p.policy_url)} target="_blank" rel="noopener noreferrer">Read the full policy ↗</a>}
          <PolicyTabs points={policyPoints(p)} company={a.name} />
          {p.notes && <div className="panel"><h3>Good to know</h3><p>{p.notes}</p></div>}
          <div className="panel mint">
            <h3>Things to be aware of</h3>
            <p>Every answer above is backed by an exact quote from their policy. Where the policy is silent, we say so; silence isn&apos;t a &quot;no&quot;.</p>
            <Link className="link" href={`/accounts/${a.id}/guidance`}>Recommended actions ›</Link>
          </div>
          <p className="muted">A summary to help you decide, not legal advice. AI can miss nuances; check the quotes and the full policy for anything important.</p>
        </>
      ) : (
        <div className="panel"><h3>Not analysed yet</h3><p>{NOT_READ[a.policyStatus ?? ""] ?? "We haven't read their privacy policy yet."}</p></div>
      )}
      <PrimaryLink href={`/accounts/${a.id}`}>Return to account</PrimaryLink>
    </>
  );
}
