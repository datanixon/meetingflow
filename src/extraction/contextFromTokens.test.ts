import { describe, it, expect } from 'vitest';
import { topicsFromTokens, conceptsFromTokens } from './contextFromTokens';
import type { PulseToken, FractureToken } from '../sources/types';

const pulse = (topic: string, startSec: number): PulseToken => ({
  kind: 'pulse', topic, weight: 1, startSec, evidence: { sourceIndices: [0], quote: 'q' },
});
const fracture = (concept: string): FractureToken => ({
  kind: 'fracture', concept, action: 'use', startSec: 0, evidence: { sourceIndices: [0], quote: 'q' },
});

describe('topicsFromTokens', () => {
  it('builds one topic per distinct token topic, label verbatim, in first-appearance order', () => {
    const topics = topicsFromTokens([pulse('Roadmap', 0), pulse('Budget', 1), pulse('Roadmap', 2)]);
    expect(topics.map(t => t.label)).toEqual(['Roadmap', 'Budget']);
    expect(topics[0].id).toBe('Roadmap');
    expect(topics[0].color).toBeTruthy();
  });

  it('truncates shortLabel past 12 chars', () => {
    const topics = topicsFromTokens([pulse('Infrastructure', 0)]);
    expect(topics[0].shortLabel).toBe('Infrastruc..');
  });
});

describe('conceptsFromTokens', () => {
  it('builds one concept per distinct token concept, on the 700x420 grid, unified', () => {
    const concepts = conceptsFromTokens([fracture('Velocity'), fracture('Budget'), fracture('Velocity')]);
    expect(concepts.map(c => c.label)).toEqual(['Velocity', 'Budget']);
    expect(concepts[0]).toMatchObject({ id: 'Velocity', x: 150, y: 100, state: 'unified', mentions: 0 });
    expect(concepts[1].x).toBe(350);
  });
});
