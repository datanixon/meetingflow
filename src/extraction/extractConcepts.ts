import type { Concept } from '../store/types';
import type { FractureToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { contentWords } from './tokenize';

const MAX_CONCEPTS = 6;
const COLS = 3;

function cap(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

export function extractConcepts(
  utterances: Utterance[],
): { concepts: Concept[]; tokens: FractureToken[] } {
  const speakersOf = new Map<string, Set<string>>();
  const freq = new Map<string, number>();
  const firstSeen = new Map<string, number>();

  utterances.forEach((u, i) => {
    contentWords(u.text).forEach(w => {
      freq.set(w, (freq.get(w) ?? 0) + 1);
      if (!firstSeen.has(w)) firstSeen.set(w, i);
      if (!speakersOf.has(w)) speakersOf.set(w, new Set());
      speakersOf.get(w)!.add(u.speaker);
    });
  });

  const candidates = [...freq.keys()]
    .filter(w => (speakersOf.get(w)?.size ?? 0) >= 2 && (freq.get(w) ?? 0) >= 2)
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
    const mentions = utterances.filter(u => contentWords(u.text).includes(w));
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

    const second = mentions.find(u => u.speaker !== first.speaker);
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
