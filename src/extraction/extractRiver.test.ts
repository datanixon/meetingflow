import { describe, it, expect } from 'vitest';
import { extractRiver } from './extractRiver';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'we should ship the feature', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'building on that idea', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Bob', text: 'actually no let us reconsider', startSec: 4, endSec: 6 },
  { index: 3, speaker: 'Bob', text: 'and another point here', startSec: 6, endSec: 8 },
];

describe('extractRiver', () => {
  it('builds one participant per distinct speaker, id = speaker', () => {
    const { participants } = extractRiver(U);
    expect(participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(participants[0].name).toBe('Alice');
    expect(participants[0].color).toBeTruthy();
  });

  it('classifies first utterance as new', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].type).toBe('new');
    expect(tokens[0].target).toBeUndefined();
    expect(tokens[0].id).toBe('river-0');
  });

  it('classifies a cross-speaker non-cue utterance as build, targeting prev token', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[1].type).toBe('build');
    expect(tokens[1].target).toBe('river-0');
    expect(tokens[1].id).toBe('river-1');
  });

  it('classifies a redirect cue as redirect, targeting prev speaker', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[2].type).toBe('redirect');
    expect(tokens[2].target).toBeUndefined();
  });

  it('classifies same-speaker continuation with no cue as new', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[3].type).toBe('new');
  });

  it('attaches evidence with the source index and full quote', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].evidence).toEqual({ sourceIndices: [0], quote: 'we should ship the feature' });
  });

  it('uses utterance timing and a short label', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].startSec).toBe(0);
    expect(tokens[0].endSec).toBe(2);
    expect(tokens[0].label).toBe('we should ship the feature');
  });

  it('marks every token degraded (heuristic build typing)', () => {
    const { tokens } = extractRiver(U);
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every(t => t.degraded === true)).toBe(true);
  });
});
