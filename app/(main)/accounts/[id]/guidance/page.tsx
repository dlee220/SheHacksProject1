import { notFound } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { adviceFor } from "@/lib/advice";
import { BackButton } from "@/components/chrome";
import { Intro, safeHref } from "@/components/ui";
import { Checklist } from "@/components/alerts";
import { PlanDeletion } from "./plan-deletion";

export default async function Guidance({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = (await loadAppData())!.accounts.find((x) => x.id === id);
  if (!a) notFound();
  const advice = adviceFor(a);
  const d = advice.deletion;
  const mailto = d.email ? `mailto:${d.email}?subject=${encodeURIComponent(`Request to delete my ${a.name} account`)}&body=${encodeURIComponent(
    `Hello,\n\nPlease delete my ${a.name} account and the personal information you hold about me, and stop sharing it with third parties. Please confirm in writing when this is done.\n\nThe email address on my account is: [your account email]\n\nThank you.`)}` : null;

  return (
    <>
      <BackButton fallback={`/accounts/${a.id}`} />
      <Intro eyebrow={a.name} title="Take control.">Small steps to better privacy, from what {a.name}&apos;s policy offers.</Intro>

      {advice.steps.length > 0 ? (
        <div className="panel mint"><h3>Recommended actions</h3><Checklist id={a.id} items={advice.steps} /></div>
      ) : <div className="panel"><h3>Recommended actions</h3><p>Their policy doesn&apos;t mention settings you can change. Check your account&apos;s privacy settings with them.</p></div>}

      <div className="panel">
        <h3>Delete your account</h3>
        <p>{d.text}</p>
        {d.quote && <blockquote className="quote">“{d.quote}”</blockquote>}
        {safeHref(d.url) && <a className="secondary" href={safeHref(d.url)} target="_blank" rel="noopener noreferrer">Open their deletion page ↗</a>}
        {mailto && <a className="secondary" href={mailto}>Email {d.email} from your email app</a>}
        {mailto && <p className="muted">Opens your own email app with a request ready to edit. We never send emails for you.</p>}
        <PlanDeletion id={a.id} planned={a.decision === "delete"} />
      </div>

      <div className="panel"><h3>Learn more</h3><a href="https://www.oaic.gov.au/privacy/your-privacy-rights" target="_blank" rel="noopener noreferrer">Your privacy rights in Australia (OAIC) ↗</a></div>
      <small>Ticking items and planning a deletion don&apos;t change anything at {a.name}.</small>
    </>
  );
}
