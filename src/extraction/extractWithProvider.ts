import type { ParsedTranscript } from '../intake/types';
import type { SourceContext, StreamToken, PulseToken, FractureToken } from '../sources/types';
import type { ExtractionResult } from './types';
import type { ExtractionProvider } from './provider';
import { extractRiver } from './extractRiver';
import { chunkUtterances } from './chunkUtterances';
import { validateTokens } from './validateTokens';
import { dedupeTokens } from './dedupeTokens';
import { topicsFromTokens, conceptsFromTokens } from './contextFromTokens';

const CHUNK_SIZE = 40;
const OVERLAP = 8;
const MAX_TOPICS = 6;
const MAX_CONCEPTS = 6;

// Async, LLM-backed counterpart of HeuristicExtractor: River stays heuristic
// (full quality), Pulse + Fracture come from the provider over overlapping
// chunks, validated (evidence mandatory) and deduped across overlaps. Topics
// and concepts are capped (to avoid off-canvas overflow), and tokens whose
// topic/concept fell outside the cap are dropped so tokens stay consistent with
// the registered context labels the engines key on. Produces the same
// ExtractionResult shape the offline path returns.
export async function extractWithProvider(
  parsed: ParsedTranscript,
  provider: ExtractionProvider,
): Promise<ExtractionResult> {
  const { participants, tokens: river } = extractRiver(parsed.utterances);

  const chunks = chunkUtterances(parsed.utterances, CHUNK_SIZE, OVERLAP);
  const perChunk = await Promise.all(
    chunks.map(c => provider.extract(c, ['pulse', 'fracture'])),
  );
  const llm = dedupeTokens(validateTokens(perChunk.flat()));

  const pulse = llm.filter((t): t is PulseToken => t.kind === 'pulse');
  const fracture = llm.filter((t): t is FractureToken => t.kind === 'fracture');

  const topics = topicsFromTokens(pulse).slice(0, MAX_TOPICS);
  const concepts = conceptsFromTokens(fracture).slice(0, MAX_CONCEPTS);
  const topicLabels = new Set(topics.map(t => t.label));
  const conceptLabels = new Set(concepts.map(c => c.label));

  const keptPulse = pulse.filter(t => topicLabels.has(t.topic));
  const keptFracture = fracture.filter(t => conceptLabels.has(t.concept));

  const tokens: StreamToken[] = [...river, ...keptPulse, ...keptFracture].sort(
    (a, b) => a.startSec - b.startSec,
  );

  const sessionDurationSec = parsed.utterances.reduce(
    (max, u) => Math.max(max, u.endSec ?? u.startSec ?? 0),
    0,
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
