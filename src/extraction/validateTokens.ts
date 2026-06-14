import type { StreamToken } from '../sources/types';

// Enforces the evidence contract on provider output, dropping anything that
// fails it (kills hallucinated / uncited flags):
//  - every token must cite >= 1 source utterance and a non-empty quote;
//  - a 'fracture'-action fracture token must cite >= 2 utterances (the two
//    divergent uses that constitute the fracture).
export function validateTokens(tokens: StreamToken[]): StreamToken[] {
  return tokens.filter(t => {
    const ev = t.evidence;
    if (!ev || ev.sourceIndices.length < 1 || ev.quote.trim() === '') return false;
    if (t.kind === 'fracture' && t.action === 'fracture' && ev.sourceIndices.length < 2) {
      return false;
    }
    return true;
  });
}
