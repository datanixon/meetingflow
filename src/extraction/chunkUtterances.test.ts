import { describe, it, expect } from 'vitest';
import { chunkUtterances } from './chunkUtterances';
import type { Utterance } from '../intake/types';

const U: Utterance[] = Array.from({ length: 10 }, (_, i) => ({
  index: i, speaker: 'A', text: `u${i}`, startSec: i, endSec: i + 1,
}));

describe('chunkUtterances', () => {
  it('produces overlapping windows that cover every utterance', () => {
    const chunks = chunkUtterances(U, 4, 1); // size 4, overlap 1 -> step 3
    expect(chunks.map(c => c.map(u => u.index))).toEqual([
      [0, 1, 2, 3],
      [3, 4, 5, 6],
      [6, 7, 8, 9],
    ]);
  });

  it('returns a single chunk when input is shorter than the window', () => {
    const chunks = chunkUtterances(U.slice(0, 3), 4, 1);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].map(u => u.index)).toEqual([0, 1, 2]);
  });

  it('returns no chunks for empty input', () => {
    expect(chunkUtterances([], 4, 1)).toEqual([]);
  });

  it('throws when overlap is not smaller than chunkSize', () => {
    expect(() => chunkUtterances(U, 2, 2)).toThrow(/overlap/i);
  });
});
