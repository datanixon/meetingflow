import { parseTranscript } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';
import { extractRemote } from './extractRemote';

const NO_CONTENT_MSG =
  'No transcript content found — the file may be empty or contain no recognisable speaker lines.';

// Glue: raw file (name + text) -> ExtractionResult ready for FileSource.
// When VITE_EXTRACT_URL is configured the transcript is extracted by the backend
// (LLM-grade Pulse/Fracture); otherwise it runs the fully-offline heuristic.
// Throws on an empty/unparseable transcript (and on a remote failure) so the UI
// can show a clear error.
export async function buildFileResult(filename: string, content: string): Promise<ExtractionResult> {
  if (!content?.trim()) {
    throw new Error(NO_CONTENT_MSG);
  }

  const url = import.meta.env.VITE_EXTRACT_URL;
  if (url) {
    return extractRemote(filename, content, url);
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
