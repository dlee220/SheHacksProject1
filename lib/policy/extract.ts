import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import { normaliseWhitespace, wordCount } from "./text";

const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,pre,blockquote";
const NEVER_TEXT = "script,style,noscript,template,svg,iframe,object,canvas";
const CHROME = "nav,header,footer,aside,[role=navigation],[role=banner],[role=contentinfo]";

/** Text of an element as lines, headings kept as "## " so chunking can split on them. */
function blocksText(root: Element | null | undefined): string {
  if (!root) return "";
  const lines: string[] = [];
  for (const el of Array.from(root.querySelectorAll(BLOCKS))) {
    // Skip blocks nested inside another block we already take (e.g. <li><p>…</p></li>).
    if (el.parentElement?.closest(BLOCKS)) continue;
    const t = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (t) lines.push(/^H[1-6]$/.test(el.tagName) ? `\n## ${t}\n` : t);
  }
  // Pages built from <div>s only: fall back to plain text (scripts already removed).
  return lines.length ? lines.join("\n") : (root.textContent ?? "");
}

/**
 * Clean, readable policy text from HTML. Page scripts never run; script/style text is
 * removed before reading. Readability's article is used only when it holds most of the
 * page's main text: policies split into accordion sections can trick it into keeping
 * one section, in which case the whole main content is used instead.
 */
export function extractPolicyText(html: string, url: string): { title: string; text: string } {
  const doc = new JSDOM(html, { url }).window.document; // no runScripts
  doc.querySelectorAll(NEVER_TEXT).forEach((el) => el.remove());
  const title = (doc.title || doc.querySelector("h1")?.textContent || "").trim();

  const main = (doc.querySelector("main, [role=main]") ?? doc.body)?.cloneNode(true) as Element | undefined;
  main?.querySelectorAll(CHROME).forEach((el) => el.remove());
  const fullText = blocksText(main);

  const article = new Readability(doc.cloneNode(true) as Document).parse();
  const articleText = article?.content
    ? blocksText(new JSDOM(`<body>${article.content}</body>`).window.document.body)
    : "";

  const useArticle = wordCount(articleText) >= 0.6 * wordCount(fullText);
  return { title, text: normaliseWhitespace(useArticle ? articleText : fullText) };
}

/** First heading or title mentions privacy: good enough to call it a privacy policy page. */
export function looksLikePrivacyPolicy(html: string, url: string): boolean {
  const d = new JSDOM(html, { url }).window.document;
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
