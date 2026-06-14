import { parseTranscript, normalizeUtterances } from '../src/intake';
import { extractWithProvider, type ExtractionProvider, type ExtractionResult } from '../src/extraction';
import type { NormalizationPlan } from '../src/intake/types';

export interface ExtractRequest {
  filename?: string;
  content?: string;
  normalization?: NormalizationPlan;
}

export type ExtractResponse =
  | { ok: true; result: ExtractionResult }
  | { ok: false; error: string };

const NO_CONTENT = 'No transcript content.';

// Pure orchestration: validate -> parse -> run the provider-backed extractor.
// Provider is injected so this is testable with MockProvider (no network).
export async function handleExtract(
  req: ExtractRequest,
  provider: ExtractionProvider,
): Promise<ExtractResponse> {
  if (!req?.content?.trim()) return { ok: false, error: NO_CONTENT };

  const parsed = parseTranscript(req.filename ?? 'transcript.txt', req.content);
  const utterances = req.normalization
    ? normalizeUtterances(parsed.utterances, req.normalization)
    : parsed.utterances;
  if (utterances.length === 0) return { ok: false, error: NO_CONTENT };

  const result = await extractWithProvider({ ...parsed, utterances }, provider);
  return { ok: true, result };
}
