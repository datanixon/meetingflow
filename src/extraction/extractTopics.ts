import type { Topic, PulseWeight } from '../store/types';
import type { PulseToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { pulsePalette } from '../viz/palettes';
import { contentWords } from './tokenize';

const MAX_TOPICS = 5;

function cap(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function shortLabel(label: string): string {
  return label.length > 12 ? label.slice(0, 10) + '..' : label;
}

export function extractTopics(
  utterances: Utterance[],
): { topics: Topic[]; tokens: PulseToken[] } {
  const freq = new Map<string, number>();
  const firstSeen = new Map<string, number>();
  utterances.forEach((u, i) => {
    contentWords(u.text).forEach(w => {
      freq.set(w, (freq.get(w) ?? 0) + 1);
      if (!firstSeen.has(w)) firstSeen.set(w, i);
    });
  });

  const topTerms = [...freq.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1] || firstSeen.get(a[0])! - firstSeen.get(b[0])!)
    .slice(0, MAX_TOPICS)
    .map(([w]) => w);

  const topics: Topic[] = topTerms.map((w, i) => ({
    id: w,
    label: cap(w),
    shortLabel: shortLabel(cap(w)),
    color: pulsePalette.topics[i % pulsePalette.topics.length],
  }));
  const termToLabel = new Map(topTerms.map(w => [w, cap(w)]));

  const tokens: PulseToken[] = [];
  utterances.forEach(u => {
    const words = contentWords(u.text);
    let best: string | null = null;
    let bestCount = 0;
    for (const term of topTerms) {
      const c = words.filter(w => w === term).length;
      if (c > bestCount) {
        bestCount = c;
        best = term;
      }
    }
    if (best && bestCount > 0) {
      const weight = Math.min(3, Math.max(1, bestCount)) as PulseWeight;
      tokens.push({
        kind: 'pulse',
        topic: termToLabel.get(best)!,
        weight,
        startSec: u.startSec ?? 0,
        evidence: { sourceIndices: [u.index], quote: u.text },
        degraded: true,
      });
    }
  });

  return { topics, tokens };
}
