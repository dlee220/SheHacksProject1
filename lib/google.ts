import { google, gmail_v1 } from "googleapis";
import { BODY_WORTHY, classifyMessage, type MessageMeta } from "./detect";
import { appUrl } from "./config";

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

export function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    // Must match an Authorised redirect URI on the Google OAuth client exactly.
    appUrl("/api/mailboxes/google/callback"),
  );
}

/**
 * One-time access: "online" means Google issues only a short-lived access token
 * (about an hour) and no refresh token, so we can never read the inbox again later.
 */
export function authUrl(state: string) {
  return oauthClient().generateAuthUrl({
    access_type: "online",
    prompt: "select_account", // let the user pick the right Google account
    scope: SCOPES,
    state,
  });
}

export async function exchangeCode(code: string) {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.access_token) throw new Error("Google returned no access token");
  // Defensive: we never ask for offline access, but if a refresh token ever comes back, kill it.
  if (tokens.refresh_token) await revokeToken(tokens.refresh_token);
  client.setCredentials({ access_token: tokens.access_token });
  const gmail = google.gmail({ version: "v1", auth: client });
  const profile = await gmail.users.getProfile({ userId: "me" });
  return {
    email: profile.data.emailAddress!.toLowerCase(),
    accessToken: tokens.access_token,
    expiresAt: tokens.expiry_date ?? Date.now() + 55 * 60_000,
  };
}

/** Tells Google to cancel our access now. Never throws; the token expires within the hour anyway. */
export async function revokeToken(token: string): Promise<boolean> {
  try {
    await oauthClient().revokeToken(token);
    return true;
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status;
    console.error("google revoke failed", { status }); // status only: errors carry the token
    return false;
  }
}

function gmailFor(accessToken: string) {
  const client = oauthClient();
  client.setCredentials({ access_token: accessToken });
  return google.gmail({ version: "v1", auth: client });
}

/** Run async jobs with a concurrency cap. */
async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  }));
  return out;
}

async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let n = 0; ; n++) {
    try { return await fn(); }
    catch (e: any) {
      const code = e?.code ?? e?.response?.status;
      if (n >= tries - 1 || ![429, 500, 503].includes(code)) throw e;
      await new Promise((r) => setTimeout(r, 2 ** n * 500 + Math.random() * 250));
    }
  }
}

const header = (m: gmail_v1.Schema$Message, name: string) =>
  m.payload?.headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? undefined;

function decode(data?: string | null) {
  return data ? Buffer.from(data, "base64url").toString("utf8") : "";
}

function extractText(part?: gmail_v1.Schema$MessagePart): string {
  if (!part) return "";
  if (part.mimeType === "text/plain") return decode(part.body?.data);
  if (part.parts?.length) {
    const plain = part.parts.map(extractText).filter(Boolean);
    if (plain.length) return plain.join("\n");
  }
  if (part.mimeType === "text/html") {
    return decode(part.body?.data)
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/\s+/g, " ");
  }
  return "";
}

/**
 * Pull message metadata (headers + snippet) for recent mail, then full bodies
 * only for the messages likely to contain personal info. Bodies are used in memory
 * for detection and never stored.
 */
export async function fetchMessages(
  accessToken: string,
  opts: { months: number; max: number; maxBodies?: number },
): Promise<MessageMeta[]> {
  const gmail = gmailFor(accessToken);

  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const res = await withRetry(() => gmail.users.messages.list({
      userId: "me",
      q: `newer_than:${opts.months}m -in:sent -in:chats -in:drafts`,
      maxResults: 500,
      pageToken,
    }));
    for (const m of res.data.messages ?? []) if (m.id) ids.push(m.id);
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken && ids.length < opts.max);
  ids.length = Math.min(ids.length, opts.max);

  const metas = await pool(ids, 20, async (id): Promise<MessageMeta> => {
    const res = await withRetry(() => gmail.users.messages.get({
      userId: "me", id, format: "metadata",
      metadataHeaders: ["From", "Reply-To", "Subject", "Date", "List-Unsubscribe"],
    }));
    const m = res.data;
    return {
      id,
      from: header(m, "From"),
      replyTo: header(m, "Reply-To"),
      subject: header(m, "Subject"),
      date: header(m, "Date") ?? (m.internalDate ? new Date(Number(m.internalDate)).toISOString() : undefined),
      snippet: m.snippet ?? undefined,
      listUnsubscribe: Boolean(header(m, "List-Unsubscribe")),
    };
  });

  const needBody = metas.filter((m) => BODY_WORTHY.includes(classifyMessage(m))).slice(0, opts.maxBodies ?? 200);
  await pool(needBody, 10, async (m) => {
    const res = await withRetry(() => gmail.users.messages.get({ userId: "me", id: m.id, format: "full" }));
    m.body = extractText(res.data.payload).slice(0, 20_000);
  });

  return metas;
}
