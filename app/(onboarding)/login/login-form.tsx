"use client";

import { useActionState } from "react";
import { requestMagicLink, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="panel" role="status">
        <h3>Check your inbox</h3>
        <p>We sent a sign-in link to <strong>{state.email}</strong>. Open it in this browser.</p>
      </div>
    );
  }

  return (
    <form action={action} className="panel">
      <input type="hidden" name="next" value={next ?? ""} />
      <label htmlFor="email">Your email address</label>
      <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required defaultValue={state.email} />
      <button className="primary" type="submit" disabled={pending}>{pending ? "Sending…" : "Email me a sign-in link →"}</button>
      {state.status === "error" && <p role="alert" className="error">{state.message}</p>}
    </form>
  );
}
