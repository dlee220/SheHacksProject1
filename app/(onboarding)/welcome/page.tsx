import Link from "next/link";
import { Intro, Radar, Section, PrimaryLink } from "@/components/ui";
import { APP_NAME } from "@/lib/config";
import { demoEnabled } from "@/lib/demo";

export default function Welcome() {
  const demo = demoEnabled();
  return (
    <>
      <Intro eyebrow="Personal privacy, reimagined" title={<>Your data.<br />Your choice.</>}>
        Discover your digital footprint, understand what you share and take control.
      </Intro>
      <Radar big="you" small="in control" animate id="welcome" />
      <div className="panel">
        <Section icon="mail" title="Discover your accounts" desc="Find services you've signed up for, from your inbox." />
        <div className="divider" />
        <Section icon="spark" title="Understand the fine print" desc="Privacy policies in plain language, with the exact quotes." />
        <div className="divider" />
        <Section icon="shield" title="Stay one step ahead" desc="Breaches and policy changes for the accounts you choose." />
      </div>
      <PrimaryLink href="/connect">Connect your email</PrimaryLink>
      <Link className="link full center" href="/login">I&apos;ve used {APP_NAME} before: sign in</Link>
      {/* A route handler (sets the demo cookie), so a plain <a>, not a prefetching <Link>. */}
      {demo && <a className="link full center" href="/demo">Just looking? Try the demo with sample data</a>}
    </>
  );
}
