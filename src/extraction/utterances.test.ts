import { describe, it, expect } from 'vitest';
import { parseTranscript } from '../intake';
import { HeuristicExtractor } from './HeuristicExtractor';
import { extractWithProvider } from './extractWithProvider';
import { MockProvider } from './MockProvider';

const parsed = parseTranscript('m.txt', 'Alice: velocity means roadmap\nBob: velocity means quality');

describe('ExtractionResult carries the raw utterances', () => {
  it('HeuristicExtractor includes parsed.utterances', () => {
    const result = new HeuristicExtractor().extract(parsed);
    expect(result.utterances).toBe(parsed.utterances);
    expect(result.utterances.map(u => u.speaker)).toEqual(['Alice', 'Bob']);
  });

  it('extractWithProvider includes parsed.utterances', async () => {
    const result = await extractWithProvider(parsed, new MockProvider());
    expect(result.utterances).toBe(parsed.utterances);
    expect(result.utterances.length).toBe(2);
  });
});
