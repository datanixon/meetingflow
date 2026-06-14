import type { Utterance } from '../src/intake/types';
import type { StreamToken } from '../src/sources/types';

// The shape the model returns per token (no startSec — the server fills it from
// the cited utterance so timing can't be hallucinated). Fracture `action` is
// intentionally restricted to 'use' | 'fracture': the LLM extraction detects
// concept *divergence* only; resolution actions (bridge/merge/resolve) are not
// requested from the model and stay out of scope for this path.
export type ModelToken =
  | { kind: 'pulse'; topic: string; weight: 1 | 2 | 3; sourceIndices: number[]; quote: string }
  | { kind: 'fracture'; concept: string; action: 'use' | 'fracture'; fragments?: string[]; sourceIndices: number[]; quote: string };

// Maps model tokens onto StreamTokens, deriving startSec (and fracture speaker)
// from the first cited utterance. Drops any token whose first cited index isn't
// in this chunk.
export function mapModelTokens(items: ModelToken[], chunk: Utterance[]): StreamToken[] {
  const byIndex = new Map(chunk.map(u => [u.index, u]));
  const out: StreamToken[] = [];

  for (const it of items) {
    const first = byIndex.get(it.sourceIndices[0]);
    if (!first) continue;
    const startSec = first.startSec ?? 0;
    const evidence = { sourceIndices: it.sourceIndices, quote: it.quote };

    if (it.kind === 'pulse') {
      out.push({ kind: 'pulse', topic: it.topic, weight: it.weight, startSec, evidence });
    } else {
      out.push({
        kind: 'fracture',
        concept: it.concept,
        action: it.action,
        fragments: it.fragments,
        speaker: first.speaker,
        startSec,
        evidence,
      });
    }
  }

  return out;
}
