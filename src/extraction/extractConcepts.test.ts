import { describe, it, expect } from 'vitest';
import { extractConcepts } from './extractConcepts';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity means shipping fast', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob',   text: 'but velocity favors code quality', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Alice', text: 'roadmap timeline discussion', startSec: 4, endSec: 6 },
  { index: 3, speaker: 'Bob',   text: 'roadmap planning session', startSec: 6, endSec: 8 },
];

describe('extractConcepts', () => {
  it('finds concepts used by >= 2 distinct speakers, label-cased', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).toContain('Velocity');
    expect(concepts.map(c => c.label)).toContain('Roadmap');
  });

  it('does not flag a single-speaker term as a concept', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).not.toContain('Shipping');
  });

  it('lays concepts out on the 700x420 grid', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts[0].x).toBe(150);
    expect(concepts[0].y).toBe(100);
    expect(concepts[0].state).toBe('unified');
  });

  it('fractures a cross-speaker concept only when the second mention has a disagreement cue', () => {
    const { tokens } = extractConcepts(U);
    const velocity = tokens.filter(t => t.concept === 'Velocity');
    expect(velocity.map(t => t.action)).toEqual(['use', 'fracture']);
  });

  it('does not fracture a shared concept with no disagreement cue', () => {
    const { tokens } = extractConcepts(U);
    const roadmap = tokens.filter(t => t.concept === 'Roadmap');
    expect(roadmap.map(t => t.action)).toEqual(['use']);
  });

  it('fracture records both speakers, is degraded, and quotes the divergent mention', () => {
    const { tokens } = extractConcepts(U);
    const frac = tokens.find(t => t.concept === 'Velocity' && t.action === 'fracture');
    expect(frac?.fragments).toEqual(['Alice', 'Bob']);
    expect(frac?.degraded).toBe(true);
    expect(frac?.evidence?.sourceIndices).toEqual([0, 1]);
    expect(frac?.evidence?.quote).toBe('but velocity favors code quality');
  });

  it('orders tokens by startSec', () => {
    const { tokens } = extractConcepts(U);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
