import { describe, it, expect } from 'vitest';
import { buildScenarioTranscript, buildFileTranscript } from './buildTranscript';
import type { RiverToken, PulseToken, FractureToken, StreamToken } from '../sources/types';
import type { Participant } from '../store/types';
import type { Utterance } from '../intake/types';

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

const utt = (index: number, text: string, over: Partial<Utterance> = {}): Utterance =>
  ({ index, speaker: 'Alex', text, ...over });

describe('buildFileTranscript', () => {
  it('maps utterances and resolves the citing token + current highlight', () => {
    const utterances: Utterance[] = [
      utt(0, 'hello', { startSec: 5 }),
      utt(1, 'world', { startSec: 6 }),
      utt(2, 'again', { startSec: 7 }),
    ];
    const tok: StreamToken = river({ id: 'r1', startSec: 6, evidence: { sourceIndices: [1], quote: 'world' } });
    const out = buildFileTranscript(utterances, [tok], tok);
    expect(out).toHaveLength(3);
    expect(out[1]).toMatchObject({ text: 'world', speaker: 'Alex', timeSec: 6, cited: true });
    expect(out[1].token).toBe(tok);
    expect(out[0].token).toBeUndefined();
    expect(out[0].cited).toBe(false);
  });

  it('marks nothing cited when there is no current token', () => {
    const out = buildFileTranscript([utt(0, 'a', { startSec: 1 })], [], null);
    expect(out[0].cited).toBe(false);
    expect(out[0].token).toBeUndefined();
  });

  it('handles untimed utterances (no startSec)', () => {
    const out = buildFileTranscript([utt(0, 'no time')], [], null);
    expect(out[0].timeSec).toBeUndefined();
    expect(out[0].text).toBe('no time');
  });
});
