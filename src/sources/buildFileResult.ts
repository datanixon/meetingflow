import { parseTranscript } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';

// Glue: raw file (name + text) -> ExtractionResult ready for FileSource.
// Throws on an empty/unparseable transcript so the UI can show a clear error.
export function buildFileResult(filename: string, content: string): ExtractionResult {
  const parsed = parseTranscript(filename, content);
  if (parsed.utterances.length === 0) {
    throw new Error('No transcript content found. Check the file format.');
  }

  const result = new HeuristicExtractor().extract(parsed);
  result.context.scenarioTitle = filename;
  result.context.scenarioInsight =
    'Offline heuristic extraction — Pulse and Fracture are approximate (no LLM).';
  return result;
}
