import { getDomain } from "tldts";

/** Email service providers that send on behalf of other companies. */
const ESP_DOMAINS = new Set([
  "sendgrid.net", "amazonses.com", "mailgun.org", "mailgun.net", "mcsv.net", "mcdlv.net",
  "list-manage.com", "mailchimpapp.net", "mandrillapp.com", "sparkpostmail.com",
  "hubspotemail.net", "hs-email.net", "klaviyomail.com", "customeriomail.com",
  "exacttarget.com", "postmarkapp.com", "mailjet.com", "sendinblue.com", "brevo.com",
  "createsend.com", "cmail19.com", "cmail20.com", "rsgsv.net", "intercom-mail.com",
  "zendesk.com", "freshdesk.com", "braze.com", "iterable.com", "sailthru.com",
]);

/** Personal mailbox providers: senders here are people, not companies. */
const PERSONAL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com", "yahoo.com.au", "icloud.com", "me.com", "mac.com", "proton.me",
  "protonmail.com", "aol.com", "bigpond.com", "bigpond.net.au", "optusnet.com.au",
  "tpg.com.au", "iinet.net.au", "fastmail.com", "zoho.com", "gmx.com",
]);

/** Sending domains that belong to a different main brand domain. */
const DOMAIN_ALIASES: Record<string, string> = {
  "facebookmail.com": "facebook.com",
  "uber.com": "uber.com",
  "ubereats.com": "uber.com",
  "amazon.com.au": "amazon.com.au",
  "marketplace.amazon.com.au": "amazon.com.au",
  "linkedin.com": "linkedin.com",
  "e.linkedin.com": "linkedin.com",
  "spotifymail.com": "spotify.com",
  "airbnbmail.com": "airbnb.com",
  "paypal.com.au": "paypal.com",
  "twitter.com": "x.com",
  "tiktokglobalshop.com": "tiktok.com",
};

/** Friendly names for common companies; everything else is derived. */
const KNOWN_NAMES: Record<string, string> = {
  "facebook.com": "Facebook", "x.com": "X (Twitter)", "uber.com": "Uber",
  "amazon.com.au": "Amazon Australia", "amazon.com": "Amazon", "linkedin.com": "LinkedIn",
  "spotify.com": "Spotify", "airbnb.com": "Airbnb", "paypal.com": "PayPal",
  "netflix.com": "Netflix", "canva.com": "Canva", "afterpay.com": "Afterpay",
  "doordash.com": "DoorDash", "menulog.com.au": "Menulog", "tiktok.com": "TikTok",
  "instagram.com": "Instagram", "ebay.com.au": "eBay", "kmart.com.au": "Kmart",
  "jbhifi.com.au": "JB Hi-Fi", "woolworths.com.au": "Woolworths", "coles.com.au": "Coles",
};

export function emailAddressOf(header: string | undefined): string | null {
  if (!header) return null;
  const angle = header.match(/<([^>]+)>/);
  const raw = (angle ? angle[1] : header).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : null;
}

export function displayNameOf(header: string | undefined): string | null {
  if (!header) return null;
  const m = header.match(/^\s*"?([^"<]+?)"?\s*</);
  return m ? m[1].trim() : null;
}

export function registrableDomain(address: string | null): string | null {
  if (!address) return null;
  const host = address.split("@")[1];
  if (!host) return null;
  const alias = DOMAIN_ALIASES[host];
  if (alias) return alias;
  const d = getDomain(host);
  if (!d) return null;
  return DOMAIN_ALIASES[d] ?? d;
}

/**
 * Work out which company a message is really from.
 * Returns null for personal senders (people emailing you) and the user's own domains.
 */
export function companyDomainFor(
  from: string | undefined,
  replyTo: string | undefined,
  ownDomains: Set<string>,
): string | null {
  let domain = registrableDomain(emailAddressOf(from));
  if (domain && ESP_DOMAINS.has(domain)) {
    // Sent through a mailing service: the Reply-To usually points at the real company.
    const viaReply = registrableDomain(emailAddressOf(replyTo));
    domain = viaReply && !ESP_DOMAINS.has(viaReply) ? viaReply : null;
  }
  if (!domain || PERSONAL_DOMAINS.has(domain) || ownDomains.has(domain)) return null;
  return domain;
}

const NAME_NOISE =
  /\b(no-?reply|do-?not-?reply|team|support|notifications?|news(letter)?|info|hello|accounts?|security|billing|orders?|updates?|mail(er)?)\b/gi;

export function companyNameFor(domain: string, displayName: string | null): string {
  if (KNOWN_NAMES[domain]) return KNOWN_NAMES[domain];
  if (displayName) {
    const cleaned = displayName.replace(NAME_NOISE, "").replace(/[|:\-–—]+/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length >= 2 && cleaned.length <= 40) return cleaned;
  }
  const label = domain.split(".")[0];
  return label.charAt(0).toUpperCase() + label.slice(1);
}
