import type { ParsedTranscript } from '../intake/types';
import type { SourceContext, StreamToken } from '../sources/types';
import type { TranscriptExtractor, ExtractionResult } from './types';
import { extractRiver } from './extractRiver';
import { extractTopics } from './extractTopics';
import { extractConcepts } from './extractConcepts';

// Fully offline extractor: River is full-quality heuristic; Pulse + Fracture
// are degraded heuristics (flagged on each token). No network, no LLM.
export class HeuristicExtractor implements TranscriptExtractor {
  extract(parsed: ParsedTranscript): ExtractionResult {
    const { participants, tokens: river } = extractRiver(parsed.utterances);
    const { topics, tokens: pulse } = extractTopics(parsed.utterances);
    const { concepts, tokens: fracture } = extractConcepts(parsed.utterances);

    const sessionDurationSec = parsed.utterances.reduce(
      (max, u) => Math.max(max, u.endSec ?? u.startSec ?? 0),
      0,
    );

    const tokens: StreamToken[] = [...river, ...pulse, ...fracture].sort(
      (a, b) => a.startSec - b.startSec,
    );

    const context: SourceContext = {
      participants,
      topics,
      concepts,
      sessionDurationSec,
      scenarioMetaphor: 'combined',
    };

    return { context, tokens, utterances: parsed.utterances };
  }
}
