import { describe, it, expect } from 'vitest';
import { dedupeTokens } from './dedupeTokens';
import type { StreamToken } from '../sources/types';

const ev = (idx: number[]) => ({ sourceIndices: idx, quote: 'q' });

describe('dedupeTokens', () => {
  it('collapses identical pulse tokens (same topic + startSec)', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    const b: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    expect(dedupeTokens([a, b])).toEqual([a]);
  });

  it('keeps pulse tokens that differ by startSec', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    const b: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 8, evidence: ev([3]) };
    expect(dedupeTokens([a, b])).toHaveLength(2);
  });

  it('collapses identical fracture tokens (same concept + action + indices)', () => {
    const a: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: ev([0, 1]) };
    const b: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: ev([0, 1]) };
    expect(dedupeTokens([a, b])).toHaveLength(1);
  });

  it('collapses fracture tokens whose sourceIndices differ only by order', () => {
    const a: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: ev([0, 1]) };
    const b: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: { sourceIndices: [1, 0], quote: 'q' } };
    expect(dedupeTokens([a, b])).toHaveLength(1);
  });

  it('sorts the survivors by startSec', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'B', weight: 1, startSec: 9, evidence: ev([1]) };
    const b: StreamToken = { kind: 'pulse', topic: 'A', weight: 1, startSec: 2, evidence: ev([0]) };
    expect(dedupeTokens([a, b]).map(t => t.startSec)).toEqual([2, 9]);
  });
});
