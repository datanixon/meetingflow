import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildFileResult } from './buildFileResult';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('buildFileResult (offline heuristic — no VITE_EXTRACT_URL)', () => {
  it('parses + extracts a transcript into an ExtractionResult with the filename as title', async () => {
    const result = await buildFileResult(
      'standup.txt',
      'Alice: velocity means shipping the roadmap\nBob: velocity means roadmap quality',
    );
    expect(result.context.scenarioTitle).toBe('standup.txt');
    expect(result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(result.tokens.length).toBeGreaterThan(0);
    expect(result.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('throws a clear error when the transcript has no parseable content', async () => {
    await expect(buildFileResult('empty.txt', '   \n\n')).rejects.toThrow(/no transcript/i);
  });
});

describe('buildFileResult (remote — VITE_EXTRACT_URL set)', () => {
  it('delegates to the extraction endpoint and returns its result', async () => {
    vi.stubEnv('VITE_EXTRACT_URL', '/api/extract');
    const serverResult = {
      ok: true,
      result: {
        context: { participants: [{ id: 'Z', name: 'Z', color: '#000' }], topics: [], concepts: [], sessionDurationSec: 5 },
        tokens: [{ kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0 }],
        utterances: [],
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => serverResult }) as Response));

    const result = await buildFileResult('remote.txt', 'Alice: hi');
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({ method: 'POST' }));
    expect(result.context.participants.map(p => p.id)).toEqual(['Z']);
    expect(result.context.scenarioTitle).toBe('remote.txt');
    expect(result.context.scenarioInsight).toMatch(/server extraction/i);
  });

  it('still rejects empty content before calling the endpoint', async () => {
    vi.stubEnv('VITE_EXTRACT_URL', '/api/extract');
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await expect(buildFileResult('empty.txt', '   ')).rejects.toThrow(/no transcript/i);
    expect(f).not.toHaveBeenCalled();
  });
});
