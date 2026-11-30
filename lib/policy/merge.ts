import { quoteFound } from "./text";
import { emptyAnalysis, type ChunkAnalysis, type PolicyAnalysis, type YesNoAnswer } from "./types";

/**
 * Hard rule 8: every answer needs an exact quote that really is in the policy text.
 * Any answer whose quote isn't found becomes "not_stated" / null and loses its quote.
 */
export function validateChunk(c: ChunkAnalysis, source: string): { chunk: ChunkAnalysis; dropped: number } {
  let dropped = 0;
  const ok = (q: string | null) => {
    const found = quoteFound(q, source);
    if (q && !found) dropped++;
    return found;
  };
  const yn = <T extends { answer: YesNoAnswer; quote: string | null }>(f: T): T =>
    f.answer === "not_stated" ? { ...f, quote: null } : ok(f.quote) ? f : { ...f, answer: "not_stated", quote: null };

  const out: ChunkAnalysis = {
    ...c,
    policy_last_updated: c.policy_last_updated.date && ok(c.policy_last_updated.quote)
      ? c.policy_last_updated : { date: null, quote: null },
    data_collected: c.data_collected.filter((d) => ok(d.quote)),
    sells_data: yn(c.sells_data),
    shares_for_ads: yn(c.shares_for_ads),
    data_stored_overseas: (() => {
      const v = yn(c.data_stored_overseas);
      return v.answer === "yes" ? v : { ...v, countries: [] };
    })(),
    retention_after_deletion: c.retention_after_deletion.summary && ok(c.retention_after_deletion.quote)
      ? c.retention_after_deletion : { summary: null, quote: null },
    deletion_method: c.deletion_method.answer === "not_stated" || ok(c.deletion_method.quote)
      ? c.deletion_method : { answer: "not_stated", quote: null },
    // A URL or email must be inside its quote or the policy text itself, not invented.
    deletion_url: (() => {
      const url = cleanUrl(c.deletion_url.url);
      return url && ok(c.deletion_url.quote) && urlInText(url, c.deletion_url.quote, source)
        ? { url, quote: c.deletion_url.quote } : { url: null, quote: null };
    })(),
    privacy_contact_email: c.privacy_contact_email.email && ok(c.privacy_contact_email.quote)
      && source.toLowerCase().includes(c.privacy_contact_email.email.toLowerCase())
      ? c.privacy_contact_email : { email: null, quote: null },
    governing_law: c.governing_law.law && ok(c.governing_law.quote) ? c.governing_law : { law: null, quote: null },
    user_controls: c.user_controls.filter((u) => ok(u.quote)).map((u) => {
      const url = cleanUrl(u.url);
      return { ...u, url: url && urlInText(url, u.quote, source) ? url : null };
    }),
  };
  return { chunk: out, dropped };
}

/**
 * Keep only a clean web link: the first http(s) URL in the value (pages sometimes leave
 * markdown like "[site](https://…)" behind). Anything else becomes null.
 */
export function cleanUrl(raw: string | null): string | null {
  const m = raw?.match(/https?:\/\/[^\s<>"'()[\]]+/i);
  return m ? m[0].replace(/[.,;:]+$/, "") : null;
}

/** A URL counts only if the policy text mentions it (with or without https://www.). */
function urlInText(url: string, quote: string | null, source: string): boolean {
  const bare = url.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  if (bare.length < 4) return false;
  return source.toLowerCase().includes(bare) || (quote ?? "").toLowerCase().includes(bare);
}

const YN_RANK: Record<YesNoAnswer, number> = { yes: 2, no: 1, not_stated: 0 };
const DELETION_RANK = { self_serve: 3, form: 2, email: 1, not_stated: 0 } as const;

/** Merge validated chunk results into one analysis (rules from the policy-analysis skill). */
export function mergeChunks(chunks: ChunkAnalysis[], policyUrl: string, dropped: number): PolicyAnalysis {
  const a = emptyAnalysis("ok", policyUrl);
  const notes = new Set<string>();
  a.dropped_quotes = dropped;

  for (const c of chunks) {
    if (!a.policy_last_updated && c.policy_last_updated.date) {
      a.policy_last_updated = c.policy_last_updated.date;
      a.evidence.policy_last_updated = c.policy_last_updated.quote ?? undefined;
    }
    if (a.policy_region === "not_stated" && c.policy_region !== "not_stated") a.policy_region = c.policy_region;

    for (const d of c.data_collected) {
      if (!a.data_collected.some((x) => x.type === d.type)) a.data_collected.push(d);
    }

    // Yes beats no beats not_stated: the most protective answer for the user wins.
    for (const key of ["sells_data", "shares_for_ads", "data_stored_overseas"] as const) {
      const f = c[key];
      if (YN_RANK[f.answer] > YN_RANK[a[key]]) {
        if (a[key] === "no" && f.answer === "yes") notes.add(`The policy says both yes and no about ${key.replace(/_/g, " ")}; showing yes.`);
        a[key] = f.answer;
        a.evidence[key] = f.quote ?? undefined;
      } else if (a[key] === "yes" && f.answer === "no") {
        notes.add(`The policy says both yes and no about ${key.replace(/_/g, " ")}; showing yes.`);
      }
    }
    if (c.data_stored_overseas.answer === "yes") {
      for (const country of c.data_stored_overseas.countries) {
        if (!a.overseas_countries.includes(country)) a.overseas_countries.push(country);
      }
    }

    // Text fields: prefer the most specific answer (one with a number beats a vague one).
    const r = c.retention_after_deletion;
    if (r.summary) {
      const cur = a.retention_after_deletion;
      if (cur === "not_stated" || (!/\d/.test(cur) && /\d/.test(r.summary))) {
        a.retention_after_deletion = r.summary;
        a.evidence.retention_after_deletion = r.quote ?? undefined;
      }
    }
    if (DELETION_RANK[c.deletion_method.answer] > DELETION_RANK[a.deletion_method]) {
      a.deletion_method = c.deletion_method.answer;
      a.evidence.deletion_method = c.deletion_method.quote ?? undefined;
    }
    if (!a.deletion_url && c.deletion_url.url) {
      a.deletion_url = c.deletion_url.url;
      a.evidence.deletion_url = c.deletion_url.quote ?? undefined;
    }
    if (!a.privacy_contact_email && c.privacy_contact_email.email) {
      a.privacy_contact_email = c.privacy_contact_email.email;
      a.evidence.privacy_contact_email = c.privacy_contact_email.quote ?? undefined;
    }
    if (a.governing_law === "not_stated" && c.governing_law.law) {
      a.governing_law = c.governing_law.law;
      a.evidence.governing_law = c.governing_law.quote ?? undefined;
    }
    for (const u of c.user_controls) {
      // Same setting = same control type and same quote (two different "other" settings can share a null URL).
      if (!a.user_controls.some((x) => x.control === u.control && x.quote === u.quote)) a.user_controls.push(u);
    }
    if (c.notes.trim()) notes.add(c.notes.trim());
  }
  a.notes = [...notes].join(" ");
  return a;
}
