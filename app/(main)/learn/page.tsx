import { Intro } from "@/components/ui";
import { APP_NAME } from "@/lib/config";

const TOPICS: [string, string][] = [
  ["Digital footprint", "The trail of accounts and information linked to you online. Every sign-up, order and newsletter adds to it."],
  ["Data breach", "When a company's data is accessed or leaked without permission. A breach at a company doesn't always mean your own data was exposed."],
  ["Unsubscribe vs delete", "Unsubscribing stops marketing emails. Your account and the information in it stay until you delete the account."],
  ["Opt out", "Many services let you turn off personalised ads, data sharing or location tracking in their settings."],
  ["Your rights in Australia", "Under the Privacy Act, you can ask a company for the personal information it holds about you, and to correct it. Companies must destroy or de-identify information they no longer need."],
];

export default function Learn() {
  return (
    <>
      <Intro eyebrow="Learn" title="Privacy, made simple.">Understand your digital rights and everyday choices.</Intro>
      {TOPICS.map(([t, d]) => <div className="panel" key={t}><h3>{t}</h3><p>{d}</p></div>)}
      <div className="panel"><h3>Trusted resources</h3>
        <p><a href="https://www.oaic.gov.au/privacy" target="_blank" rel="noopener noreferrer">OAIC privacy information ↗</a></p>
        <a href="https://haveibeenpwned.com/" target="_blank" rel="noopener noreferrer">Have I Been Pwned ↗</a></div>
      {/* POST, so a link preview or prefetch can never sign someone out. */}
      <form action="/auth/sign-out" method="post" className="panel row">
        <div className="grow"><h3>Signed in</h3><small>Sign out of {APP_NAME} on this device.</small></div>
        <button type="submit" className="secondary">Sign out</button>
      </form>
    </>
  );
}
