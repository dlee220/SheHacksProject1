import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ChunkAnalysisSchema, type ChunkAnalysis } from "./types";
import { POLICY_SYSTEM_PROMPT, chunkMessage } from "./prompt";

/**
 * Analyse one chunk of policy text with Claude. Only public policy text and the company
 * domain are sent (privacy-guard item 8): never anything about the user.
 */
let client: Anthropic | null = null;
function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  return (client ??= new Anthropic());
}

function model(): string {
  const m = process.env.ANTHROPIC_MODEL?.trim();
  if (!m) throw new Error("ANTHROPIC_MODEL is not set");
  return m;
}

export class AnalysisFailed extends Error {}

export async function analyseChunk(domain: string, n: number, total: number, chunk: string): Promise<ChunkAnalysis> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await anthropic().beta.messages.parse({
        model: model(),
        max_tokens: 16000,
        // If the model declines, the API re-runs the request on Anthropic's recommended fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium", format: betaZodOutputFormat(ChunkAnalysisSchema) },
        system: [{ type: "text", text: POLICY_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: chunkMessage(domain, n, total, chunk) }],
      });
    } catch (e: unknown) {
      if (e instanceof Anthropic.AuthenticationError) throw new AnalysisFailed("Anthropic API key was rejected");
      if (e instanceof Anthropic.NotFoundError) throw new AnalysisFailed("ANTHROPIC_MODEL names a model that doesn't exist");
      if (e instanceof Anthropic.BadRequestError) throw new AnalysisFailed(`Claude API rejected the request: ${e.message}`);
      if (e instanceof Anthropic.APIError && attempt === 0) continue; // 429/5xx already retried by the SDK; one more go
      throw e;
    }
    if (res.stop_reason === "refusal") throw new AnalysisFailed("Claude declined to analyse this policy");
    if (res.stop_reason === "max_tokens") continue;
    if (res.parsed_output) return res.parsed_output;
  }
  throw new AnalysisFailed("No valid analysis after two attempts");
}

/** Run async jobs with a concurrency cap. */
export async function pool<T, R>(items: T[], size: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  }));
  return out;
}
