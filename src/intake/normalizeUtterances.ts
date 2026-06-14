import type { Utterance, NormalizationPlan } from './types';

// Applies the user's speaker decisions before extraction: drops excluded
// speakers, renames the rest to their canonical label, and re-indexes the
// survivors 0..n-1 so evidence sourceIndices and River targets stay consistent
// with the array the store keeps for the evidence drawer.
export function normalizeUtterances(utterances: Utterance[], plan: NormalizationPlan): Utterance[] {
  const excluded = new Set(plan.excluded);
  return utterances
    .filter(u => !excluded.has(u.speaker))
    .map((u, i) => ({ ...u, speaker: plan.canonicalOf[u.speaker] ?? u.speaker, index: i }));
}
