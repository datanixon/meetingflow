import type { ExtractionResult } from '../extraction/types';
import type { NormalizationPlan } from '../intake/types';

// Shape of the /api/extract response envelope (mirrors server/extractHandler.ts).
interface ExtractResponse {
  ok: boolean;
  result?: ExtractionResult;
  error?: string;
}

const GENERIC_ERROR = 'Extraction service failed — check that the server is running.';

// Sends a transcript to the Plan-5 extraction endpoint and unwraps the result.
// Stamps the filename as the title and a degraded-aware insight so the UI can
// say whether Pulse/Fracture came from the LLM or the offline heuristic. Throws
// (for the caller's try/catch) on a transport failure or a not-ok envelope.
export async function extractRemote(
  filename: string,
  content: string,
  url: string,
  plan?: NormalizationPlan,
): Promise<ExtractionResult> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(plan ? { filename, content, normalization: plan } : { filename, content }),
  });

  const data = (await res.json().catch(() => ({ ok: false }))) as ExtractResponse;
  // Validate the shape at the network trust boundary: a malformed envelope (no
  // result, or a result missing its context / tokens / utterances) becomes a
  // clean error instead of a later TypeError when we stamp the context, read
  // tokens, or map the transcript lines for the evidence drawer.
  if (
    !res.ok ||
    !data.ok ||
    !data.result?.context ||
    !Array.isArray(data.result.tokens) ||
    !Array.isArray(data.result.utterances)
  ) {
    throw new Error(data.error ?? GENERIC_ERROR);
  }

  const result = data.result;
  result.context.scenarioTitle = filename;
  // River is *always* heuristic (server-side) so its degraded flag is not a
  // signal about the LLM — only Pulse/Fracture degradation means the provider
  // fell back (mock / no key). Checking all tokens would always read heuristic.
  const pulseFractureDegraded = result.tokens.some(
    t => (t.kind === 'pulse' || t.kind === 'fracture') && t.degraded,
  );
  result.context.scenarioInsight = pulseFractureDegraded
    ? 'Server extraction — heuristic Pulse/Fracture (no LLM key configured).'
    : 'Server extraction — LLM-grade Pulse/Fracture.';
  result.context.extractionKind = pulseFractureDegraded ? 'heuristic' : 'llm';
  return result;
}
