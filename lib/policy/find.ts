import { politeGet, safeUrl } from "./fetch";
import { looksLikePrivacyPolicy, privacyLinks } from "./extract";

const PATHS = ["/privacy", "/privacy-policy", "/legal/privacy", "/privacy-notice", "/legal/privacy-policy"];

export type FoundPolicy =
  | { found: true; url: string; contentType: string; body: string }
  | { found: false };

function isHtml(ct: string) { return /html|xml/i.test(ct) || !ct; }

/**
 * Find a company's privacy policy page: common paths first, then a "privacy" link on
 * the homepage. Never guesses: if nothing looks like a privacy policy, returns not found.
 */
export async function findPolicy(domain: string): Promise<FoundPolicy> {
  const hosts = domain.startsWith("www.") ? [domain] : [domain, `www.${domain}`];

  for (const host of hosts) {
    for (const path of PATHS) {
      const r = await politeGet(`https://${host}${path}`);
      if (!r.ok) continue;
      if (/pdf/i.test(r.contentType)) return { found: true, ...r };
      if (isHtml(r.contentType) && looksLikePrivacyPolicy(r.body, r.url)) return { found: true, ...r };
    }
  }

  for (const host of hosts) {
    const home = await politeGet(`https://${host}/`);
    if (!home.ok || !isHtml(home.contentType)) continue;
    for (const link of privacyLinks(home.body, home.url).slice(0, 3)) {
      if (!safeUrl(link)) continue;
      const r = await politeGet(link);
      if (!r.ok) continue;
      if (/pdf/i.test(r.contentType)) return { found: true, ...r };
      if (isHtml(r.contentType) && looksLikePrivacyPolicy(r.body, r.url)) return { found: true, ...r };
    }
  }
  return { found: false };
}
