import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { APP_NAME, appUrl } from "@/lib/config";
import { SmokeTest } from "./smoke-test";

export const metadata = { title: `Smoke test · ${APP_NAME}` };

const CONNECT_MESSAGES: Record<string, string> = {
  cancelled: "Gmail connection cancelled.",
  failed: "Couldn't connect Gmail. Check the Google Cloud redirect URI and that this address is a test user.",
};

/**
 * Phase 0 smoke test: connect Gmail, run a scan, view the raw dashboard JSON.
 * Phase 1 replaces this page with the real Accounts screen.
 */
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ connect?: string; connected?: string }>;
}) {
  const { connect, connected } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(appUrl("/login?next=/dashboard"));

  const { data: mailboxes } = await supabase
    .from("mailboxes")
    .select("id, email, verified_via, verified_at, scan_enabled, last_scan_at")
    .order("created_at");

  return (
    <main className="page stack">
      <h1>Smoke test</h1>
      <p className="muted">Signed in as {user.email}. Temporary page for checking the backend works.</p>
      {connected && (
        <p role="status">
          Connected {connected}. Scan it now: access is one-time, lasts up to an hour, and is cancelled as soon as the scan finishes.
        </p>
      )}
      {connect && <p role="alert" className="error">{CONNECT_MESSAGES[connect] ?? "Something went wrong."}</p>}

      <SmokeTest mailboxes={mailboxes ?? []} />

      <form action="/auth/sign-out" method="post">
        <button type="submit" className="secondary">Sign out</button>
      </form>
    </main>
  );
}
