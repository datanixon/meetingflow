import type { ExtractionProvider, ProviderKind } from './provider';
import type { Utterance } from '../intake/types';
import type { StreamToken } from '../sources/types';
import { cap, contentWords } from './tokenize';

// Deterministic, offline stand-in for a real LLM provider. For each utterance it
// emits a pulse token (topic = capitalized first content word); for fracture it
// emits a 'use' on a concept's first mention and a 'fracture' when a later
// utterance by a different speaker reuses that concept. Used for tests and as
// the interface reference. The real Claude/Azure/Bedrock provider lands in the
// next plan.
export class MockProvider implements ExtractionProvider {
  async extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]> {
    const tokens: StreamToken[] = [];
    const firstByConcept = new Map<string, { speaker: string; index: number }>();

    for (const u of chunk) {
      const words = contentWords(u.text);
      if (words.length === 0) continue;
      const concept = cap(words[0]);
      const startSec = u.startSec ?? 0;

      if (kinds.includes('pulse')) {
        tokens.push({ kind: 'pulse', topic: concept, weight: 1, startSec, degraded: true, evidence: { sourceIndices: [u.index], quote: u.text } });
      }

      if (kinds.includes('fracture')) {
        const prev = firstByConcept.get(concept);
        if (prev === undefined) {
          firstByConcept.set(concept, { speaker: u.speaker, index: u.index });
          tokens.push({ kind: 'fracture', concept, action: 'use', speaker: u.speaker, startSec, degraded: true, evidence: { sourceIndices: [u.index], quote: u.text } });
        } else if (prev.speaker !== u.speaker) {
          tokens.push({
            kind: 'fracture',
            concept,
            action: 'fracture',
            fragments: [prev.speaker, u.speaker],
            speaker: u.speaker,
            startSec,
            degraded: true,
            evidence: { sourceIndices: [prev.index, u.index], quote: u.text },
          });
        }
      }
    }

    return tokens;
  }
}
