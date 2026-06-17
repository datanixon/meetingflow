import { describe, it, expect } from 'vitest';
import { buildScenarioTranscript } from './buildTranscript';
import type { RiverToken, PulseToken, FractureToken, StreamToken } from '../sources/types';
import type { Participant } from '../store/types';

const people: Participant[] = [
  { id: 'A', name: 'Alex', color: '#111' },
  { id: 'B', name: 'Blake', color: '#222' },
];

const river = (over: Partial<RiverToken>): RiverToken => ({
  kind: 'river', speaker: 'A', type: 'new', startSec: 0, endSec: 8, isFinal: true, ...over,
});

describe('buildScenarioTranscript', () => {
  it('maps river tokens to entries with speaker, text, and type tag', () => {
    const tokens: StreamToken[] = [
      river({ id: 'r1', speaker: 'A', type: 'new', label: 'Opens', startSec: 60 }),
      river({ id: 'r2', speaker: 'B', type: 'build', target: 'r1', label: 'Adds', startSec: 120 }),
      river({ speaker: 'A', type: 'redirect', label: 'Back', startSec: 180 }),
    ];
    const out = buildScenarioTranscript(tokens, people);
    expect(out.map(e => e.text)).toEqual(['Opens', 'Adds', 'Back']);
    expect(out[0]).toMatchObject({ speaker: 'Alex', tag: 'new', timeSec: 60 });
    expect(out[1]).toMatchObject({ speaker: 'Blake', tag: 'build→Alex' });
    expect(out[2].tag).toBe('redirect');
  });

  it('sorts entries by startSec', () => {
    const tokens: StreamToken[] = [
      river({ label: 'second', startSec: 120 }),
      river({ label: 'first', startSec: 30 }),
    ];
    expect(buildScenarioTranscript(tokens, people).map(e => e.text)).toEqual(['first', 'second']);
  });

  it('maps pulse and fracture tokens', () => {
    const pulse: PulseToken = { kind: 'pulse', topic: 'Budget', weight: 2, startSec: 10 };
    const frac: FractureToken = { kind: 'fracture', concept: 'scope', action: 'fracture', meaning: 'two meanings', speaker: 'B', startSec: 20 };
    const out = buildScenarioTranscript([pulse, frac], people);
    expect(out[0]).toMatchObject({ text: 'Budget', tag: 'w2', speaker: undefined });
    expect(out[1]).toMatchObject({ text: 'two meanings', tag: 'fracture', speaker: 'Blake' });
  });

  it('attaches synthetic evidence so the drawer is never blank', () => {
    const out = buildScenarioTranscript([river({ label: 'Opens', startSec: 0 })], people);
    expect(out[0].token!.evidence).toEqual({ sourceIndices: [], quote: 'Opens' });
  });
});
