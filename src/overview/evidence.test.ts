import { describe, it, expect } from 'vitest';
import { citedLineRows } from './evidence';
import type { Utterance } from '../intake/types';

const utterances: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'a' },
  { index: 1, speaker: 'Bob', text: 'b' },
  { index: 2, speaker: 'Cara', text: 'c' },
];

describe('citedLineRows', () => {
  it('marks cited utterances and leaves the rest uncited', () => {
    expect(citedLineRows(utterances, [1])).toEqual([
      { utterance: utterances[0], cited: false },
      { utterance: utterances[1], cited: true },
      { utterance: utterances[2], cited: false },
    ]);
  });

  it('handles multiple cited indices', () => {
    const rows = citedLineRows(utterances, [0, 2]);
    expect(rows.map(r => r.cited)).toEqual([true, false, true]);
  });

  it('returns all-uncited rows when no indices cite the transcript', () => {
    expect(citedLineRows(utterances, [99]).every(r => !r.cited)).toBe(true);
  });

  it('returns an empty array for an empty transcript', () => {
    expect(citedLineRows([], [0])).toEqual([]);
  });
});
