import type { Utterance } from '../intake/types';

// Splits utterances into overlapping windows so cross-boundary context (a
// concept introduced near the end of one chunk and diverged at the start of the
// next) survives. Consecutive chunks share `overlap` trailing utterances.
export function chunkUtterances(
  utterances: Utterance[],
  chunkSize: number,
  overlap: number,
): Utterance[][] {
  if (chunkSize <= overlap) {
    throw new Error('chunkSize must be greater than overlap');
  }
  if (utterances.length === 0) return [];

  const step = chunkSize - overlap;
  const chunks: Utterance[][] = [];
  for (let start = 0; start < utterances.length; start += step) {
    chunks.push(utterances.slice(start, start + chunkSize));
    if (start + chunkSize >= utterances.length) break;
  }
  return chunks;
}
