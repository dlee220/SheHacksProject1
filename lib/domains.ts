import { getDomain } from "tldts";

/** Email service providers that send on behalf of other companies. */
const ESP_DOMAINS = new Set([
  "sendgrid.net", "amazonses.com", "mailgun.org", "mailgun.net", "mcsv.net", "mcdlv.net",
  "list-manage.com", "mailchimpapp.net", "mandrillapp.com", "sparkpostmail.com",
  "hubspotemail.net", "hs-email.net", "klaviyomail.com", "customeriomail.com",
  "exacttarget.com", "postmarkapp.com", "mailjet.com", "sendinblue.com", "brevo.com",
  "createsend.com", "cmail19.com", "cmail20.com", "rsgsv.net", "intercom-mail.com",
  "zendesk.com", "freshdesk.com", "braze.com", "iterable.com", "sailthru.com",
  "shopifyemail.com", // Shopify stores send order emails from here; Reply-To is the store
  // Sign-in / auth relays: they send on behalf of whatever app uses them, so the sender
  // isn't a company holding your data (e.g. our own magic-link emails come via Supabase).
  "supabase.io", "supabase.co", "auth0user.net", "firebaseapp.com", "clerk.dev", "accounts.dev",
]);

/**
 * The company behind each mailbox provider. Every user of that inbox has an account there,
 * so listing it is noise (and "delete your Google account" would delete the inbox itself).
 */
const MAILBOX_PROVIDERS: Record<string, string[]> = {
  "gmail.com": ["google.com"],
  "googlemail.com": ["google.com"],
};

export function mailboxProviderDomains(mailboxEmail: string): string[] {
  return MAILBOX_PROVIDERS[mailboxEmail.split("@")[1]?.toLowerCase() ?? ""] ?? [];
}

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
  "tiktokv.com": "tiktok.com",
  "redditmail.com": "reddit.com",
  "quoramail.com": "quora.com",
  "expediamail.com": "expedia.com",
  "afterpay.com.au": "afterpay.com",
  "ebay.com": "ebay.com.au",
  "steampowered.com": "steampowered.com",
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
  "pinterest.com": "Pinterest", "google.com": "Google", "apple.com": "Apple",
  "microsoft.com": "Microsoft", "reddit.com": "Reddit", "discord.com": "Discord",
  "duolingo.com": "Duolingo", "sephora.com.au": "Sephora", "theiconic.com.au": "THE ICONIC",
  "asos.com": "ASOS", "linktr.ee": "Linktree", "shein.com": "SHEIN", "temu.com": "Temu",
  "myer.com.au": "Myer", "davidjones.com": "David Jones", "bigw.com.au": "BIG W",
  "target.com.au": "Target Australia", "officeworks.com.au": "Officeworks",
  "bunnings.com.au": "Bunnings", "chemistwarehouse.com.au": "Chemist Warehouse",
  "priceline.com.au": "Priceline", "deliveroo.com.au": "Deliveroo",
  "hellofresh.com.au": "HelloFresh", "youtube.com": "YouTube", "snapchat.com": "Snapchat",
  "telstra.com": "Telstra", "optus.com.au": "Optus", "vodafone.com.au": "Vodafone",
  "commbank.com.au": "CommBank", "nab.com.au": "NAB", "anz.com": "ANZ",
  "westpac.com.au": "Westpac", "ing.com.au": "ING", "zip.co": "Zip",
  "booking.com": "Booking.com", "expedia.com": "Expedia", "qantas.com": "Qantas",
  "virginaustralia.com": "Virgin Australia", "jetstar.com": "Jetstar",
  "dropbox.com": "Dropbox", "notion.so": "Notion", "github.com": "GitHub", "zoom.us": "Zoom",
  "adobe.com": "Adobe", "steampowered.com": "Steam", "ticketek.com.au": "Ticketek",
  "ticketmaster.com.au": "Ticketmaster", "seek.com.au": "SEEK", "gumtree.com.au": "Gumtree",
  "realestate.com.au": "realestate.com.au", "domain.com.au": "Domain",
  "my.gov.au": "myGov", "ato.gov.au": "ATO", "quora.com": "Quora", "medium.com": "Medium",
  "strava.com": "Strava", "airtasker.com": "Airtasker",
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

/** True for domains that are never shown as a company (mailing services, people, ignored). */
export function isNonCompanyDomain(domain: string, ignore: Set<string>): boolean {
  return ESP_DOMAINS.has(domain) || PERSONAL_DOMAINS.has(domain) || ignore.has(domain);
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
  /\b(no-?reply|do-?not-?reply|team|support|notifications?|news(letter)?|info|hello|accounts?|security|billing|orders?|updates?|mail(er)?|auth|receipts?|alerts?)\b/gi;

export function companyNameFor(domain: string, displayName: string | null): string {
  if (KNOWN_NAMES[domain]) return KNOWN_NAMES[domain];
  if (displayName) {
    // "Sarah from Frank Green" -> "Frank Green"; "The Frank Green Team" -> "Frank Green"
    const named = displayName.match(/\bfrom\s+(.+)$/i)?.[1]
      ?? displayName.match(/^the\s+(.+?)\s+team$/i)?.[1]
      ?? displayName;
    const cleaned = named.replace(NAME_NOISE, "").replace(/[|:\-–—]+/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length >= 2 && cleaned.length <= 40) return cleaned;
  }
  const label = domain.split(".")[0];
  return label.charAt(0).toUpperCase() + label.slice(1);
}
