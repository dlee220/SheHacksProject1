import { notFound } from "next/navigation";
import { loadAppData } from "@/lib/app-data";
import { BackButton } from "@/components/chrome";
import { Intro } from "@/components/ui";
import { EventCard } from "@/components/alerts";

export default async function Updates({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = (await loadAppData())!;
  const a = data.accounts.find((x) => x.id === id);
  if (!a) notFound();
  const mine = data.alerts.filter((e) => e.accountId === a.id);
  return (
    <>
      <BackButton fallback={`/accounts/${a.id}`} />
      <Intro eyebrow={a.name} title="Recent updates.">Breaches, policy changes and things worth reviewing for {a.name}.</Intro>
      {mine.length ? mine.map((e) => <EventCard key={e.key} e={e} tile={a.tile} reviewed={data.reviewed.includes(e.key)} />)
        : <div className="panel">Nothing to report for {a.name} right now.</div>}
    </>
  );
}
