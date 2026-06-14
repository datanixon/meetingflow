import { describe, it, expect } from 'vitest';
import { extractWithProvider } from './extractWithProvider';
import type { ExtractionProvider, ProviderKind } from './provider';
import type { Utterance, ParsedTranscript } from '../intake/types';
import type { StreamToken } from '../sources/types';

const utterances: Utterance[] = Array.from({ length: 50 }, (_, i) => ({
  index: i,
  speaker: i % 2 === 0 ? 'A' : 'B',
  text: `word${i} more text`,
  startSec: i,
  endSec: i + 1,
}));
const parsed: ParsedTranscript = { hasRealTiming: true, speakers: ['A', 'B'], utterances };

// One valid pulse per utterance from a small topic set (3 topics — under the
// cap, so nothing is filtered) plus one always-invalid uncited pulse per chunk.
class StubProvider implements ExtractionProvider {
  async extract(chunk: Utterance[], _kinds: ProviderKind[]): Promise<StreamToken[]> {
    const out: StreamToken[] = chunk.map(u => ({
      kind: 'pulse',
      topic: `Topic${u.index % 3}`,
      weight: 1,
      startSec: u.startSec ?? 0,
      evidence: { sourceIndices: [u.index], quote: u.text },
    }));
    out.push({ kind: 'pulse', topic: 'Uncited', weight: 1, startSec: 0 }); // dropped by validation
    return out;
  }
}

describe('extractWithProvider', () => {
  it('validates (drops uncited) and dedupes across chunk overlap', async () => {
    const { tokens } = await extractWithProvider(parsed, new StubProvider());
    const pulse = tokens.filter(t => t.kind === 'pulse');
    // 50 distinct utterances (unique startSec) -> 50 pulse; the 8 overlap dups
    // collapse and 'Uncited' is dropped. 3 topics are under the cap so none filtered.
    expect(pulse).toHaveLength(50);
    expect(pulse.some(t => (t as { topic: string }).topic === 'Uncited')).toBe(false);
  });

  it('holds the engine key contracts (river speaker in ids, pulse topic in labels)', async () => {
    const { context, tokens } = await extractWithProvider(parsed, new StubProvider());
    const ids = new Set(context.participants.map(p => p.id));
    tokens.filter(t => t.kind === 'river').forEach(t => {
      expect(ids.has((t as { speaker: string }).speaker)).toBe(true);
    });
    const labels = new Set(context.topics.map(t => t.label));
    tokens.filter(t => t.kind === 'pulse').forEach(t => {
      expect(labels.has((t as { topic: string }).topic)).toBe(true);
    });
  });

  it('returns tokens sorted by startSec and sets sessionDurationSec + metaphor', async () => {
    const { context, tokens } = await extractWithProvider(parsed, new StubProvider());
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(context.sessionDurationSec).toBe(50);
    expect(context.scenarioMetaphor).toBe('combined');
  });

  it('caps topics to the max and drops tokens whose topic was capped out', async () => {
    class ManyTopics implements ExtractionProvider {
      async extract(chunk: Utterance[]): Promise<StreamToken[]> {
        return chunk.map(u => ({
          kind: 'pulse', topic: `T${u.index}`, weight: 1, startSec: u.startSec ?? 0,
          evidence: { sourceIndices: [u.index], quote: u.text },
        }));
      }
    }
    const short: ParsedTranscript = {
      hasRealTiming: true, speakers: ['A'],
      utterances: Array.from({ length: 12 }, (_, i) => ({ index: i, speaker: 'A', text: `t${i} word`, startSec: i, endSec: i + 1 })),
    };
    const { context, tokens } = await extractWithProvider(short, new ManyTopics());
    expect(context.topics).toHaveLength(6); // MAX_TOPICS
    const labels = new Set(context.topics.map(t => t.label));
    tokens.filter(t => t.kind === 'pulse').forEach(t => {
      expect(labels.has((t as { topic: string }).topic)).toBe(true);
    });
  });
});
