/** Company categories for the footprint filters, plus placeholder logo tiles (no brand artwork). */

export const CATEGORIES = [
  "Shopping", "Social media", "Entertainment", "Food & delivery", "Travel",
  "Productivity", "Finance", "Fitness", "Government", "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

const BY_DOMAIN: Record<string, Category> = {
  // Shopping
  "ebay.com.au": "Shopping", "kmart.com.au": "Shopping", "sephora.com.au": "Shopping",
  "mecca.com": "Shopping", "theiconic.com.au": "Shopping", "asos.com": "Shopping",
  "amazon.com.au": "Shopping", "amazon.com": "Shopping", "shein.com": "Shopping", "temu.com": "Shopping",
  "myer.com.au": "Shopping", "davidjones.com": "Shopping", "bigw.com.au": "Shopping",
  "target.com.au": "Shopping", "jbhifi.com.au": "Shopping", "officeworks.com.au": "Shopping",
  "bunnings.com.au": "Shopping", "chemistwarehouse.com.au": "Shopping", "priceline.com.au": "Shopping",
  "woolworths.com.au": "Shopping", "coles.com.au": "Shopping", "afterpay.com": "Finance",
  // Social media
  "instagram.com": "Social media", "facebook.com": "Social media", "pinterest.com": "Social media",
  "tiktok.com": "Social media", "x.com": "Social media", "snapchat.com": "Social media",
  "reddit.com": "Social media", "linkedin.com": "Social media", "discord.com": "Social media",
  "linktr.ee": "Social media", "quora.com": "Social media", "medium.com": "Social media",
  // Entertainment
  "spotify.com": "Entertainment", "netflix.com": "Entertainment", "youtube.com": "Entertainment",
  "steampowered.com": "Entertainment", "ticketek.com.au": "Entertainment", "ticketmaster.com.au": "Entertainment",
  "duolingo.com": "Entertainment",
  // Food & delivery
  "uber.com": "Food & delivery", "doordash.com": "Food & delivery", "menulog.com.au": "Food & delivery",
  "deliveroo.com.au": "Food & delivery", "hellofresh.com.au": "Food & delivery",
  // Travel
  "airbnb.com": "Travel", "booking.com": "Travel", "expedia.com": "Travel", "qantas.com": "Travel",
  "virginaustralia.com": "Travel", "jetstar.com": "Travel",
  // Productivity
  "canva.com": "Productivity", "notion.so": "Productivity", "dropbox.com": "Productivity",
  "github.com": "Productivity", "zoom.us": "Productivity", "adobe.com": "Productivity",
  "microsoft.com": "Productivity", "apple.com": "Productivity", "seek.com.au": "Productivity",
  "airtasker.com": "Productivity",
  // Finance
  "paypal.com": "Finance", "commbank.com.au": "Finance", "cba.com.au": "Finance", "nab.com.au": "Finance",
  "anz.com": "Finance", "westpac.com.au": "Finance", "ing.com.au": "Finance", "zip.co": "Finance",
  // Fitness
  "strava.com": "Fitness",
  // Government
  "my.gov.au": "Government", "ato.gov.au": "Government",
};

export function categoryFor(domain: string): Category {
  if (BY_DOMAIN[domain]) return BY_DOMAIN[domain];
  if (domain.endsWith(".gov.au")) return "Government";
  return "Other";
}

/** Calm tile colours that pass AA with white text. Picked by name, not by brand colour. */
const TILE_COLOURS = ["#247caa", "#197e7f", "#2f6f9f", "#3b6e5c", "#5a5f9c", "#8a4f7d", "#9a5b2e", "#3f5f7a"];

export function logoTile(name: string): { label: string; colour: string } {
  const clean = name.replace(/[^\p{L}\p{N} ]/gu, "").trim() || "?";
  const words = clean.split(/\s+/);
  const label = (words.length > 1 ? words[0][0] + words[1][0] : clean.slice(0, 1)).toUpperCase();
  let h = 0;
  for (const ch of clean) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return { label, colour: TILE_COLOURS[h % TILE_COLOURS.length] };
}
