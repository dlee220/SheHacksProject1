import { Resend } from "resend";
import { adminClient } from "./supabase/admin";
import { hashCode, safeEqual, sixDigitCode } from "./crypto";
import { APP_NAME } from "./config";

const MAX_ATTEMPTS = 5;
const TTL_MINUTES = 15;

/** VERIFY_FROM_EMAIL may be a bare address or "Name <address>"; a bare address gets APP_NAME. */
function fromAddress(): string {
  const raw = process.env.VERIFY_FROM_EMAIL?.trim();
  if (!raw) throw new Error("VERIFY_FROM_EMAIL is not set");
  return raw.includes("<") ? raw : `${APP_NAME} <${raw}>`;
}

/** Add an extra address (not scanned, used for breach monitoring) and email it a code. */
export async function startEmailVerification(userId: string, rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address");

  const db = adminClient();
  const { data: mailbox, error } = await db.from("mailboxes")
    .upsert({ user_id: userId, email }, { onConflict: "user_id,email" })
    .select("id, verified_at").single();
  if (error || !mailbox) throw error ?? new Error("Could not add address");
  if (mailbox.verified_at) return { mailboxId: mailbox.id, alreadyVerified: true };

  const code = sixDigitCode();
  await db.from("mailbox_secrets").upsert({
    mailbox_id: mailbox.id,
    verify_code_hash: hashCode(code, mailbox.id),
    verify_expires_at: new Date(Date.now() + TTL_MINUTES * 60_000).toISOString(),
    verify_attempts: 0,
  });

  await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: fromAddress(),
    to: email,
    subject: `Your ${APP_NAME} code: ${code}`,
    text: `Your verification code is ${code}. It expires in ${TTL_MINUTES} minutes.\n\nIf you didn't ask to add this address to ${APP_NAME}, ignore this email.`,
  });

  return { mailboxId: mailbox.id, alreadyVerified: false };
}

export async function confirmEmailVerification(userId: string, mailboxId: string, code: string) {
  const db = adminClient();
  const { data: mailbox } = await db.from("mailboxes")
    .select("id").eq("id", mailboxId).eq("user_id", userId).single();
  if (!mailbox) throw new Error("Address not found");

  const { data: s } = await db.from("mailbox_secrets").select("*").eq("mailbox_id", mailboxId).single();
  if (!s?.verify_code_hash || !s.verify_expires_at) throw new Error("Request a new code");
  if (new Date(s.verify_expires_at) < new Date()) throw new Error("This code has expired. Request a new one");
  if (s.verify_attempts >= MAX_ATTEMPTS) throw new Error("Too many attempts. Request a new code");

  const ok = safeEqual(hashCode(code.trim(), mailboxId), s.verify_code_hash);
  if (!ok) {
    await db.from("mailbox_secrets").update({ verify_attempts: s.verify_attempts + 1 }).eq("mailbox_id", mailboxId);
    throw new Error("That code doesn't match");
  }

  await db.from("mailbox_secrets")
    .update({ verify_code_hash: null, verify_expires_at: null, verify_attempts: 0 }).eq("mailbox_id", mailboxId);
  await db.from("mailboxes")
    .update({ verified_via: "code", verified_at: new Date().toISOString() }).eq("id", mailboxId);
}
