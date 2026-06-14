import { describe, it, expect } from 'vitest';
import { MockProvider } from './MockProvider';
import type { Utterance } from '../intake/types';

const chunk: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity matters', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity differs', startSec: 2, endSec: 4 },
];

describe('MockProvider', () => {
  it('emits a pulse token per utterance with evidence', async () => {
    const tokens = await new MockProvider().extract(chunk, ['pulse']);
    const pulse = tokens.filter(t => t.kind === 'pulse');
    expect(pulse).toHaveLength(2);
    expect(pulse[0].evidence?.sourceIndices).toEqual([0]);
  });

  it('emits a use then a cross-speaker fracture for a shared concept', async () => {
    const tokens = await new MockProvider().extract(chunk, ['fracture']);
    const frac = tokens.filter(t => t.kind === 'fracture');
    expect(frac.map(t => (t as { action: string }).action)).toEqual(['use', 'fracture']);
    const fracture = frac.find(t => (t as { action: string }).action === 'fracture');
    expect((fracture as { evidence?: { sourceIndices: number[] } }).evidence?.sourceIndices).toEqual([0, 1]);
  });

  it('only emits the kinds it is asked for', async () => {
    const tokens = await new MockProvider().extract(chunk, ['pulse']);
    expect(tokens.every(t => t.kind === 'pulse')).toBe(true);
  });
});
