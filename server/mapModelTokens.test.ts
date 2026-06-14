import { describe, it, expect } from 'vitest';
import { mapModelTokens, type ModelToken } from './mapModelTokens';
import type { Utterance } from '../src/intake/types';

const chunk: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity matters', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity differs', startSec: 2, endSec: 4 },
];

describe('mapModelTokens', () => {
  it('maps a pulse item, filling startSec from the cited utterance', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Velocity', weight: 2, sourceIndices: [1], quote: 'velocity differs' },
    ];
    const out = mapModelTokens(items, chunk);
    expect(out).toEqual([
      { kind: 'pulse', topic: 'Velocity', weight: 2, startSec: 2, evidence: { sourceIndices: [1], quote: 'velocity differs' } },
    ]);
  });

  it('maps a fracture item, filling speaker + startSec from the first cited utterance', () => {
    const items: ModelToken[] = [
      { kind: 'fracture', concept: 'Velocity', action: 'fracture', fragments: ['Alice', 'Bob'], sourceIndices: [0, 1], quote: 'velocity differs' },
    ];
    const out = mapModelTokens(items, chunk);
    expect(out[0]).toEqual({
      kind: 'fracture', concept: 'Velocity', action: 'fracture', fragments: ['Alice', 'Bob'],
      speaker: 'Alice', startSec: 0, evidence: { sourceIndices: [0, 1], quote: 'velocity differs' },
    });
  });

  it('drops an item whose first sourceIndex is not in the chunk (hallucinated reference)', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Ghost', weight: 1, sourceIndices: [99], quote: 'nope' },
    ];
    expect(mapModelTokens(items, chunk)).toEqual([]);
  });

  it('drops an item with no sourceIndices', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Ghost', weight: 1, sourceIndices: [], quote: 'nope' },
    ];
    expect(mapModelTokens(items, chunk)).toEqual([]);
  });

  it('falls back to startSec 0 for an untimed cited utterance (plain-text transcript)', () => {
    const untimed: Utterance[] = [{ index: 0, speaker: 'Alice', text: 'velocity matters' }];
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Velocity', weight: 1, sourceIndices: [0], quote: 'velocity matters' },
    ];
    const out = mapModelTokens(items, untimed);
    expect(out[0].startSec).toBe(0);
  });
});
