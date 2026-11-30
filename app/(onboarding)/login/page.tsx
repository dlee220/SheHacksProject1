import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { APP_NAME, appUrl, safeNextPath } from "@/lib/config";
import { Intro, Section } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata = { title: `Sign in · ${APP_NAME}` };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  if (await currentUser()) redirect(appUrl(safeNextPath(next)));

  return (
    <>
      <Intro eyebrow="Get started" title="Sign in to continue.">
        We&apos;ll email you a link. No password needed.
      </Intro>
      {error === "link" && (
        <p role="alert" className="error">
          That sign-in link didn&apos;t work. It may have expired or been opened in a different browser. Request a new one.
        </p>
      )}
      <LoginForm next={next} />
      <div className="panel mint">
        <Section icon="shield" title="Your privacy comes first" desc="We never store your emails, and we never ask for your email password." />
      </div>
    </>
  );
}
