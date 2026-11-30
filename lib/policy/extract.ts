import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import { normaliseWhitespace } from "./text";

const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,pre,blockquote";

/**
 * Clean, readable policy text from HTML. Headings are kept as "## " lines so chunking
 * can split on them and quotes stay recognisable. Scripts and styles never run.
 */
export function extractPolicyText(html: string, url: string): { title: string; text: string } {
  const dom = new JSDOM(html, { url }); // no runScripts: page scripts are never executed
  const doc = dom.window.document;
  const title = (doc.title || doc.querySelector("h1")?.textContent || "").trim();

  const article = new Readability(doc.cloneNode(true) as Document).parse();
  const root = article?.content
    ? new JSDOM(`<body>${article.content}</body>`).window.document.body
    : doc.body;

  const lines: string[] = [];
  const blocks = Array.from(root?.querySelectorAll(BLOCKS) ?? []);
  for (const el of blocks) {
    // Skip blocks nested inside another block we already take (e.g. <li><p>…</p></li>).
    if (el.parentElement?.closest(BLOCKS)) continue;
    const t = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!t) continue;
    lines.push(/^H[1-6]$/.test(el.tagName) ? `\n## ${t}\n` : t);
  }
  const text = lines.length ? lines.join("\n") : (root?.textContent ?? "");
  return { title, text: normaliseWhitespace(text) };
}

/** First heading or title mentions privacy: good enough to call it a privacy policy page. */
export function looksLikePrivacyPolicy(html: string, url: string): boolean {
  const dom = new JSDOM(html, { url });
  const d = dom.window.document;
  const head = `${d.title} ${d.querySelector("h1")?.textContent ?? ""} ${d.querySelector("h2")?.textContent ?? ""}`;
  return /privacy/i.test(head);
}

/** Links on a page whose text or href mentions privacy, best first (text match before href match). */
export function privacyLinks(html: string, url: string): string[] {
  const d = new JSDOM(html, { url }).window.document;
  const scored: { href: string; score: number }[] = [];
  for (const a of Array.from(d.querySelectorAll("a[href]"))) {
    const href = (a as HTMLAnchorElement).href;
    const text = (a.textContent ?? "").toLowerCase();
    const h = href.toLowerCase();
    let score = 0;
    if (/privacy (policy|notice|statement)/.test(text)) score = 3;
    else if (/privacy/.test(text)) score = 2;
    else if (/privacy/.test(h)) score = 1;
    if (score) scored.push({ href, score });
  }
  return [...new Set(scored.sort((x, y) => y.score - x.score).map((s) => s.href))];
}
