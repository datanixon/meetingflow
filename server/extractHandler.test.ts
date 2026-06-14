import { describe, it, expect } from 'vitest';
import { handleExtract } from './extractHandler';
import { MockProvider } from '../src/extraction';

describe('handleExtract', () => {
  it('parses + extracts a transcript into an ExtractionResult', async () => {
    const res = await handleExtract(
      { filename: 'standup.txt', content: 'Alice: velocity means roadmap\nBob: velocity means quality' },
      new MockProvider(),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
      expect(res.result.tokens.length).toBeGreaterThan(0);
      expect(res.result.utterances.map(u => u.speaker)).toEqual(['Alice', 'Bob']);
    }
  });

  it('returns an error for empty content', async () => {
    const res = await handleExtract({ filename: 'x.txt', content: '   ' }, new MockProvider());
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });

  it('returns an error for content with no parseable utterances', async () => {
    const res = await handleExtract({ filename: 'x.vtt', content: 'WEBVTT\n\nNOTE only' }, new MockProvider());
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });

  it('applies the normalization plan (merge + exclude) before extracting', async () => {
    const res = await handleExtract(
      {
        filename: 'm.txt',
        content: 'John: velocity roadmap\nBot: recording started\nJohn Smith: velocity quality',
        normalization: { canonicalOf: { John: 'John Smith', 'John Smith': 'John Smith' }, excluded: ['Bot'] },
      },
      new MockProvider(),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.context.participants.map(p => p.id)).toEqual(['John Smith']);
      expect(res.result.utterances.map(u => u.speaker)).toEqual(['John Smith', 'John Smith']);
    }
  });

  it('returns an error when normalization excludes every speaker', async () => {
    const res = await handleExtract(
      { filename: 'm.txt', content: 'Bot: only the bot', normalization: { canonicalOf: {}, excluded: ['Bot'] } },
      new MockProvider(),
    );
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });
});
