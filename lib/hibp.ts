import { getDomain } from "tldts";
import { APP_NAME } from "./config";

const BASE = "https://haveibeenpwned.com/api/v3";
// HIBP requires a descriptive user agent; derived from the app name unless overridden.
const UA = process.env.HIBP_USER_AGENT || `${APP_NAME.replace(/\s+/g, "-")}-Prototype`;

export interface Breach {
  Name: string;
  Title: string;
  Domain: string;
  BreachDate: string;
  AddedDate: string;
  PwnCount: number;
  DataClasses: string[];
  IsVerified: boolean;
  IsSensitive: boolean;
  IsSpamList: boolean;
  IsFabricated: boolean;
  IsRetired?: boolean;
}

/**
 * Full public catalogue of breaches. Free, no API key needed.
 * Cached for a day by Next's fetch cache.
 */
export async function getAllBreaches(): Promise<Breach[]> {
  const res = await fetch(`${BASE}/breaches`, {
    headers: { "user-agent": UA },
    next: { revalidate: 86400 },
  } as RequestInit);
  if (!res.ok) throw new Error(`HIBP breaches list failed: ${res.status}`);
  return res.json();
}

/**
 * Which of the user's account domains have had a public breach.
 * Works without an API key, so it's always available.
 */
export function breachesForDomains(all: Breach[], domains: string[]): Map<string, Breach[]> {
  const wanted = new Set(domains);
  const out = new Map<string, Breach[]>();
  for (const b of all) {
    if (!b.Domain || b.IsFabricated || b.IsSpamList || b.IsRetired) continue;
    const d = getDomain(b.Domain);
    if (!d || !wanted.has(d)) continue;
    out.set(d, [...(out.get(d) ?? []), b]);
  }
  return out;
}

export type EmailBreachResult =
  | { status: "ok"; breaches: Breach[] }
  | { status: "not_configured" }
  | { status: "rate_limited"; retryAfterSeconds: number };

/**
 * Breaches a specific address appeared in. Needs a paid HIBP key.
 * ONLY call this for addresses the user has verified they own.
 */
export async function breachesForEmail(email: string): Promise<EmailBreachResult> {
  const key = process.env.HIBP_API_KEY;
  if (!key) return { status: "not_configured" };

  // Demo mode: look up HIBP's official test address instead of the real one,
  // so a live demo never shows (or queries) a real person's breach history.
  const lookup = process.env.HIBP_DEMO_MODE === "true"
    ? "account-exists@hibp-integration-tests.com"
    : email;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(
      `${BASE}/breachedaccount/${encodeURIComponent(lookup)}?truncateResponse=false`,
      { headers: { "hibp-api-key": key, "user-agent": UA }, cache: "no-store" },
    );
    if (res.status === 404) return { status: "ok", breaches: [] };
    if (res.ok) return { status: "ok", breaches: await res.json() };
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? "2");
      if (attempt === 0 && wait <= 10) { await new Promise((r) => setTimeout(r, wait * 1000)); continue; }
      return { status: "rate_limited", retryAfterSeconds: wait };
    }
    throw new Error(`HIBP lookup failed: ${res.status}`);
  }
  return { status: "rate_limited", retryAfterSeconds: 10 };
}
