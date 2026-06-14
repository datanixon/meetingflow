import { parseTranscript } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';

const NO_CONTENT_MSG =
  'No transcript content found — the file may be empty or contain no recognisable speaker lines.';

// Glue: raw file (name + text) -> ExtractionResult ready for FileSource.
// Throws on an empty/unparseable transcript so the UI can show a clear error.
export function buildFileResult(filename: string, content: string): ExtractionResult {
  if (!content?.trim()) {
    throw new Error(NO_CONTENT_MSG);
  }

  const parsed = parseTranscript(filename, content);
  if (parsed.utterances.length === 0) {
    throw new Error(NO_CONTENT_MSG);
  }

  const result = new HeuristicExtractor().extract(parsed);
  result.context.scenarioTitle = filename;
  result.context.scenarioInsight =
    'Offline heuristic extraction — Pulse and Fracture are approximate (no LLM).';
  return result;
}
