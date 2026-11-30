import { APP_NAME } from "../config";
import { robotsAllows } from "./text";

/**
 * Polite fetching for public privacy-policy pages:
 * - https only, public hostnames only (domains come from email senders, which anyone
 *   can forge, so never fetch IP literals, localhost or internal names);
 * - honours robots.txt; at most 1 request per second per host; 15 s timeout; 3 MB cap;
 * - identifies the app in the User-Agent.
 */

const UA_TOKEN = `${APP_NAME.replace(/\s+/g, "")}-PolicyChecker`;
function userAgent() {
  const site = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return `${UA_TOKEN}/0.1 (privacy policy summaries${site ? `; +${site}` : ""})`;
}

const MAX_BYTES = 3_000_000;
const lastHit = new Map<string, number>();
const robotsCache = new Map<string, Promise<string>>();

/** Public internet hostname: has a dot, not an IP literal, not a local/internal name. */
export function isPublicHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (!h.includes(".") || h.length > 253) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false; // IPv4 / IPv6 literals
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/.test(h)) return false;
  return /^[a-z0-9.-]+$/.test(h);
}

export function safeUrl(raw: string, base?: string): URL | null {
  try {
    const u = new URL(raw, base);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
    return isPublicHost(u.hostname) ? u : null;
  } catch {
    return null;
  }
}

async function politeDelay(host: string) {
  const wait = (lastHit.get(host) ?? 0) + 1000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

async function rawGet(url: URL): Promise<Response> {
  await politeDelay(url.hostname);
  return fetch(url, {
    headers: { "user-agent": userAgent(), accept: "text/html,application/xhtml+xml,application/pdf;q=0.5" },
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
}

async function robotsFor(host: string): Promise<string> {
  let p = robotsCache.get(host);
  if (!p) {
    p = rawGet(new URL(`https://${host}/robots.txt`))
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    robotsCache.set(host, p);
  }
  return p;
}

export type FetchResult =
  | { ok: true; url: string; contentType: string; body: string }
  | { ok: false; reason: "blocked_url" | "robots" | "http_error" | "too_large" | "network"; status?: number };

/** GET a public page politely. Returns the final URL after redirects. */
export async function politeGet(rawUrl: string): Promise<FetchResult> {
  const url = safeUrl(rawUrl);
  if (!url) return { ok: false, reason: "blocked_url" };
  if (!robotsAllows(await robotsFor(url.hostname), url.pathname, UA_TOKEN)) return { ok: false, reason: "robots" };

  let res: Response;
  try {
    res = await rawGet(url);
  } catch {
    return { ok: false, reason: "network" };
  }
  const final = safeUrl(res.url || url.toString());
  if (!final) return { ok: false, reason: "blocked_url" };
  if (final.hostname !== url.hostname &&
      !robotsAllows(await robotsFor(final.hostname), final.pathname, UA_TOKEN)) {
    return { ok: false, reason: "robots" };
  }
  if (!res.ok) return { ok: false, reason: "http_error", status: res.status };
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return { ok: false, reason: "too_large" };

  const contentType = res.headers.get("content-type") ?? "";
  const body = await res.text();
  if (body.length > MAX_BYTES) return { ok: false, reason: "too_large" };
  return { ok: true, url: final.toString(), contentType, body };
}
