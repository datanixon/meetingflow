import { describe, it, expect } from 'vitest';
import { extractConcepts } from './extractConcepts';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity means shipping fast', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity means code quality', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Alice', text: 'unrelated chatter here today', startSec: 4, endSec: 6 },
];

describe('extractConcepts', () => {
  it('finds concepts used by >= 2 distinct speakers, label-cased', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).toContain('Velocity');
  });

  it('does not flag a single-speaker term as a concept', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).not.toContain('Chatter');
  });

  it('lays concepts out on the 700x420 grid', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts[0].x).toBe(150);
    expect(concepts[0].y).toBe(100);
    expect(concepts[0].state).toBe('unified');
  });

  it('emits a use token then a fracture token for the cross-speaker concept', () => {
    const { tokens } = extractConcepts(U);
    const velocity = tokens.filter(t => t.concept === 'Velocity');
    expect(velocity.map(t => t.action)).toEqual(['use', 'fracture']);
  });

  it('fracture token records both speakers as fragments and is degraded with evidence', () => {
    const { tokens } = extractConcepts(U);
    const frac = tokens.find(t => t.concept === 'Velocity' && t.action === 'fracture');
    expect(frac?.fragments).toEqual(['Alice', 'Bob']);
    expect(frac?.degraded).toBe(true);
    expect(frac?.evidence?.sourceIndices).toEqual([0, 1]);
  });

  it('orders tokens by startSec', () => {
    const { tokens } = extractConcepts(U);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
