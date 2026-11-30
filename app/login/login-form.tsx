"use client";

import { useActionState } from "react";
import { requestMagicLink, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <p role="status">
        Check <strong>{state.email}</strong> for a sign-in link. Open it in this browser.
      </p>
    );
  }

  return (
    <form action={action} className="stack">
      <input type="hidden" name="next" value={next ?? ""} />
      <label htmlFor="email">Your email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      <button type="submit" disabled={pending}>{pending ? "Sending…" : "Email me a sign-in link"}</button>
      {state.status === "error" && <p role="alert" className="error">{state.message}</p>}
    </form>
  );
}
