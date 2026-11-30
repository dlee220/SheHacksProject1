import { createHash } from "crypto";

/** Whitespace-normalised text; used for hashing and as the source for quote checks. */
export function normaliseWhitespace(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n").trim();
}

export function contentHash(text: string): string {
  return createHash("sha256").update(normaliseWhitespace(text)).digest("hex");
}

/** Loose form for quote matching: case, whitespace, quote marks and dashes don't matter. */
function loose(s: string): string {
  return s.toLowerCase()
    .replace(/[‘’‛′`]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/­/g, "")                   // soft hyphen
    .replace(/\s+/g, " ")
    .trim();
}

export const MAX_QUOTE_CHARS = 400; // prompt asks for 300; allow a little slack, never essays

/**
 * True if `quote` appears in `source` (ignoring case, whitespace, quote marks and dashes).
 * Quotes with ellipses are rejected: they aren't exact quotes.
 */
export function quoteFound(quote: string | null | undefined, source: string): boolean {
  if (!quote) return false;
  const q = loose(quote);
  if (q.length < 8 || quote.length > MAX_QUOTE_CHARS) return false;
  if (/\.\.\.|…/.test(quote)) return false;
  return loose(source).includes(q);
}

export function wordCount(text: string): number {
  return (text.match(/\S+/g) ?? []).length;
}

/**
 * Split policy text into chunks of roughly `target` words, on headings ("## ") first,
 * then paragraphs, then sentences. Never splits mid-sentence.
 */
export function chunkText(text: string, target = 3500, max = 4500): string[] {
  const sections = text.split(/\n(?=#{1,6} )/);
  const pieces: string[] = [];
  for (const s of sections) {
    if (wordCount(s) <= max) { pieces.push(s); continue; }
    for (const para of s.split(/\n\s*\n/)) {
      if (wordCount(para) <= max) { pieces.push(para); continue; }
      const sentences = para.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [para];
      let buf = "";
      for (const sent of sentences) {
        if (buf && wordCount(buf) + wordCount(sent) > target) { pieces.push(buf.trim()); buf = ""; }
        buf += sent;
      }
      if (buf.trim()) pieces.push(buf.trim());
    }
  }
  const chunks: string[] = [];
  let cur = "";
  for (const p of pieces) {
    if (cur && wordCount(cur) + wordCount(p) > target) { chunks.push(cur.trim()); cur = ""; }
    cur += (cur ? "\n\n" : "") + p;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

/**
 * Minimal robots.txt check for one path. Uses the group for our user-agent token if
 * present, else "*". Longest matching Allow/Disallow rule wins; Allow wins ties.
 */
export function robotsAllows(robotsTxt: string, path: string, uaToken: string): boolean {
  type Group = { agents: string[]; rules: { allow: boolean; path: string }[] };
  const groups: Group[] = [];
  let cur: Group | null = null;
  let lastWasAgent = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && cur) {
      if (val) cur.rules.push({ allow: key === "allow", path: val });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  const token = uaToken.toLowerCase();
  const group = groups.find((g) => g.agents.some((a) => a !== "*" && token.includes(a)))
    ?? groups.find((g) => g.agents.includes("*"));
  if (!group) return true;

  const matches = (rule: string) => {
    const re = new RegExp("^" + rule.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")
      .replace(/\\\$$/, "$"));
    return re.test(path);
  };
  let best: { allow: boolean; len: number } | null = null;
  for (const r of group.rules) {
    if (!matches(r.path)) continue;
    const len = r.path.length;
    if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
  }
  return best ? best.allow : true;
}
