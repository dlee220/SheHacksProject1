"use server";

import { sendMagicLink } from "@/lib/auth";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

export async function requestMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const result = await sendMagicLink(email, String(form.get("next") ?? ""));
  return result.ok
    ? { status: "sent", email: email.trim().toLowerCase() }
    : { status: "error", message: result.error, email };
}
