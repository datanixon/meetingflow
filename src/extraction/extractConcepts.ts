import type { Concept } from '../store/types';
import type { FractureToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { contentWords, cap } from './tokenize';
import { hasDisagreementCue } from './disagreementCue';

const MAX_CONCEPTS = 6;
const COLS = 3;

export function extractConcepts(
  utterances: Utterance[],
): { concepts: Concept[]; tokens: FractureToken[] } {
  const wordsByUtterance = utterances.map(u => contentWords(u.text));

  const speakersOf = new Map<string, Set<string>>();
  const firstSeen = new Map<string, number>();

  utterances.forEach((u, i) => {
    wordsByUtterance[i].forEach(w => {
      if (!firstSeen.has(w)) firstSeen.set(w, i);
      if (!speakersOf.has(w)) speakersOf.set(w, new Set());
      speakersOf.get(w)!.add(u.speaker);
    });
  });

  const candidates = [...speakersOf.keys()]
    .filter(w => speakersOf.get(w)!.size >= 2)
    .sort((a, b) => firstSeen.get(a)! - firstSeen.get(b)!)
    .slice(0, MAX_CONCEPTS);

  const concepts: Concept[] = candidates.map((w, i) => ({
    id: w,
    label: cap(w),
    x: 150 + (i % COLS) * 200,
    y: 100 + Math.floor(i / COLS) * 150,
    state: 'unified',
    fragments: [],
    bridges: [],
    mentions: 0,
  }));

  const tokens: FractureToken[] = [];
  for (const w of candidates) {
    const label = cap(w);
    const mentions = utterances.filter((_u, idx) => wordsByUtterance[idx].includes(w));
    if (mentions.length === 0) continue;

    const first = mentions[0];
    tokens.push({
      kind: 'fracture',
      concept: label,
      action: 'use',
      speaker: first.speaker,
      startSec: first.startSec ?? 0,
      evidence: { sourceIndices: [first.index], quote: first.text },
      degraded: true,
    });

    const second = mentions.find(u => u.speaker !== first.speaker && hasDisagreementCue(u.text));
    if (second) {
      tokens.push({
        kind: 'fracture',
        concept: label,
        action: 'fracture',
        fragments: [first.speaker, second.speaker],
        speaker: second.speaker,
        startSec: second.startSec ?? 0,
        evidence: { sourceIndices: [first.index, second.index], quote: second.text },
        degraded: true,
      });
    }
  }

  tokens.sort((a, b) => a.startSec - b.startSec);
  return { concepts, tokens };
}
