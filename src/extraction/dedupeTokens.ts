import type { StreamToken } from '../sources/types';

// Overlapping chunks re-emit tokens for the utterances they share. A logical
// token is keyed by its content + position so the duplicates collapse to one.
function keyOf(t: StreamToken): string {
  if (t.kind === 'pulse') return `pulse|${t.topic}|${t.startSec}`;
  if (t.kind === 'fracture') {
    const idx = [...(t.evidence?.sourceIndices ?? [])].sort((a, b) => a - b).join(',');
    return `fracture|${t.concept}|${t.action}|${idx}`;
  }
  return `river|${t.speaker}|${t.startSec}`;
}

// Keeps the first occurrence of each logical token, then sorts by startSec.
export function dedupeTokens(tokens: StreamToken[]): StreamToken[] {
  const seen = new Set<string>();
  const out: StreamToken[] = [];
  for (const t of tokens) {
    const k = keyOf(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.sort((a, b) => a.startSec - b.startSec);
}
