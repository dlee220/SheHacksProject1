import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { formatDateAU } from "@/lib/policy-view";
import { BackButton } from "@/components/chrome";
import { Intro, Tag } from "@/components/ui";
import { Checklist, ReviewButton } from "@/components/alerts";

export default async function AlertPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const data = (await loadAppData())!;
  const e = data.alerts.find((x) => x.key === decodeURIComponent(key));
  if (!e) notFound();
  const reviewed = data.reviewed.includes(e.key);
  return (
    <>
      <BackButton fallback="/radar" />
      <Intro eyebrow={e.company} title={e.title}>{e.source}{e.date ? ` · ${formatDateAU(e.date)}` : ""}</Intro>
      <Tag>{e.type}</Tag><Tag tone={e.priority === "Urgent" ? "red" : e.priority === "Important" ? "amber" : ""}>{e.priority}</Tag>
      <div className="panel"><h3>What happened?</h3><p>{e.desc}</p>{e.quote && <><div className="quote-label">From their policy</div><blockquote className="quote">“{e.quote}”</blockquote></>}</div>
      <div className="panel"><h3>What could this mean for you?</h3><p>{e.impact}</p></div>
      <div className="panel"><h3>How can you check?</h3><p>{e.check}</p>
        {e.type === "Breaches" && <a href="https://haveibeenpwned.com/" target="_blank" rel="noopener noreferrer">Check your email independently ↗</a>}</div>
      {e.steps.length > 0 && <div className="panel mint"><h3>What you can do</h3><Checklist id={`alert-${e.key}`} items={e.steps.map((s) => ({ text: s, url: null, quote: null }))} /></div>}
      <Link className="link" href={`/accounts/${e.accountId}`}>Go to {e.company} ›</Link>
      <ReviewButton alertKey={e.key} reviewed={reviewed} />
    </>
  );
}
