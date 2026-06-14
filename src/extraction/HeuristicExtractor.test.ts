import { describe, it, expect } from 'vitest';
import { HeuristicExtractor } from './HeuristicExtractor';
import type { ParsedTranscript } from '../intake/types';
import type { RiverToken, FractureToken, PulseToken } from '../sources/types';

const parsed: ParsedTranscript = {
  hasRealTiming: true,
  speakers: ['Alice', 'Bob'],
  utterances: [
    { index: 0, speaker: 'Alice', text: 'velocity means shipping the roadmap', startSec: 0, endSec: 3 },
    { index: 1, speaker: 'Bob', text: 'velocity means roadmap quality instead', startSec: 3, endSec: 6 },
  ],
};

describe('HeuristicExtractor', () => {
  it('produces a context whose participant ids match river token speakers', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const ids = new Set(context.participants.map(p => p.id));
    tokens.filter((t): t is RiverToken => t.kind === 'river').forEach(t => {
      expect(ids.has(t.speaker)).toBe(true);
    });
  });

  it('produces fracture tokens whose concept matches a registered concept label', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const labels = new Set(context.concepts.map(c => c.label));
    const frac = tokens.filter((t): t is FractureToken => t.kind === 'fracture');
    expect(frac.length).toBeGreaterThan(0);
    frac.forEach(t => expect(labels.has(t.concept)).toBe(true));
  });

  it('produces pulse tokens whose topic matches a registered topic label', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const labels = new Set(context.topics.map(t => t.label));
    const pulse = tokens.filter((t): t is PulseToken => t.kind === 'pulse');
    expect(pulse.length).toBeGreaterThan(0);
    pulse.forEach(t => expect(labels.has(t.topic)).toBe(true));
  });

  it('returns tokens ordered by startSec', () => {
    const { tokens } = new HeuristicExtractor().extract(parsed);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('sets sessionDurationSec to the last utterance end and metaphor combined', () => {
    const { context } = new HeuristicExtractor().extract(parsed);
    expect(context.sessionDurationSec).toBe(6);
    expect(context.scenarioMetaphor).toBe('combined');
  });
});
