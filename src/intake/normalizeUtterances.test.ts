import { describe, it, expect } from 'vitest';
import { normalizeUtterances } from './normalizeUtterances';
import type { Utterance } from './types';

const utterances: Utterance[] = [
  { index: 0, speaker: 'John', text: 'a', startSec: 0, endSec: 1 },
  { index: 1, speaker: 'Bot', text: 'recording started', startSec: 1, endSec: 2 },
  { index: 2, speaker: 'John Smith', text: 'b', startSec: 2, endSec: 3 },
  { index: 3, speaker: 'Mary', text: 'c', startSec: 3, endSec: 4 },
];

describe('normalizeUtterances', () => {
  it('renames speakers to their canonical label', () => {
    const out = normalizeUtterances(utterances, {
      canonicalOf: { John: 'John Smith', 'John Smith': 'John Smith' },
      excluded: [],
    });
    expect(out.map(u => u.speaker)).toEqual(['John Smith', 'Bot', 'John Smith', 'Mary']);
  });

  it('drops excluded speakers and re-indexes the survivors 0..n-1', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: {}, excluded: ['Bot'] });
    expect(out.map(u => u.speaker)).toEqual(['John', 'John Smith', 'Mary']);
    expect(out.map(u => u.index)).toEqual([0, 1, 2]);
  });

  it('preserves timing and text while re-indexing', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: {}, excluded: ['Bot'] });
    expect(out[1]).toEqual({ index: 1, speaker: 'John Smith', text: 'b', startSec: 2, endSec: 3 });
  });

  it('leaves a speaker unchanged when not in canonicalOf', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: { John: 'John Smith' }, excluded: [] });
    expect(out.find(u => u.text === 'c')!.speaker).toBe('Mary');
  });
});
