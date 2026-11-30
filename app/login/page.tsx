import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { APP_NAME, appUrl, safeNextPath } from "@/lib/config";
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
    <main className="page">
      <h1>{APP_NAME}</h1>
      <p>Find out where your information is stored online, and how to delete it.</p>
      <p className="muted">We never store your emails.</p>
      {error === "link" && (
        <p role="alert" className="error">
          That sign-in link didn't work. It may have expired or been opened in a different browser. Request a new one.
        </p>
      )}
      <LoginForm next={next} />
    </main>
  );
}
