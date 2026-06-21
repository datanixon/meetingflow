import { describe, it, expect, vi, afterEach } from 'vitest';
import { extractRemote } from './extractRemote';
import type { ExtractionResult } from '../extraction/types';

function makeResult(degraded: boolean): ExtractionResult {
  return {
    context: {
      participants: [{ id: 'Alice', name: 'Alice', color: '#c0392b' }],
      topics: [],
      concepts: [],
      sessionDurationSec: 10,
    },
    tokens: [{ kind: 'pulse', topic: 'Roadmap', weight: 2, startSec: 0, ...(degraded ? { degraded: true } : {}) }],
    utterances: [],
  };
}

function mockFetch(impl: () => { status?: number; body: unknown }) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    const { status = 200, body } = impl();
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('extractRemote', () => {
  it('POSTs filename+content to the url and returns the unwrapped result', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const out = await extractRemote('standup.txt', 'Alice: hi', '/api/extract');

    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ filename: 'standup.txt', content: 'Alice: hi' }),
    }));
    expect(out.context.scenarioTitle).toBe('standup.txt');
    expect(out.context.participants.map(p => p.id)).toEqual(['Alice']);
  });

  it('labels the insight LLM-grade when no token is degraded', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const out = await extractRemote('a.txt', 'x', '/api/extract');
    expect(out.context.scenarioInsight).toMatch(/llm/i);
  });

  it('labels the insight heuristic when a pulse/fracture token is degraded', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(true) } }));
    const out = await extractRemote('a.txt', 'x', '/api/extract');
    expect(out.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('labels LLM-grade when only River is degraded (River is always heuristic)', async () => {
    const result: ExtractionResult = {
      context: { participants: [], topics: [], concepts: [], sessionDurationSec: 10 },
      tokens: [
        { kind: 'river', speaker: 'Alice', type: 'new', startSec: 0, endSec: 8, isFinal: true, degraded: true },
        { kind: 'pulse', topic: 'Roadmap', weight: 2, startSec: 1 },
      ],
      utterances: [],
    };
    mockFetch(() => ({ body: { ok: true, result } }));
    const out = await extractRemote('a.txt', 'x', '/api/extract');
    expect(out.context.scenarioInsight).toMatch(/llm-grade/i);
    expect(out.context.scenarioInsight).not.toMatch(/heuristic/i);
  });

  it('throws the server error message when the envelope is not ok', async () => {
    mockFetch(() => ({ status: 400, body: { ok: false, error: 'No transcript content.' } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow('No transcript content.');
  });

  it('throws the generic error when result is present but has no context', async () => {
    mockFetch(() => ({ body: { ok: true, result: { tokens: [], context: null } } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });

  it('throws the generic error when result has a context but no tokens array', async () => {
    mockFetch(() => ({ body: { ok: true, result: { context: { participants: [], topics: [], concepts: [], sessionDurationSec: 0 } } } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });

  it('throws the generic error when result has context + tokens but no utterances array', async () => {
    mockFetch(() => ({ body: { ok: true, result: { context: { participants: [], topics: [], concepts: [], sessionDurationSec: 0 }, tokens: [] } } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });

  it('throws the generic error on a not-ok envelope with no error field', async () => {
    mockFetch(() => ({ status: 500, body: { ok: false } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });

  it('throws the generic error when the response body is not valid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => { throw new Error('bad json'); },
    }) as unknown as Response));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });

  it('includes the normalization plan in the POST body when given', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const plan = { canonicalOf: { John: 'John Smith' }, excluded: ['Bot'] };
    await extractRemote('a.txt', 'x', '/api/extract', plan);
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      body: JSON.stringify({ filename: 'a.txt', content: 'x', normalization: plan }),
    }));
  });

  it('omits normalization from the body when no plan is given', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    await extractRemote('a.txt', 'x', '/api/extract');
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      body: JSON.stringify({ filename: 'a.txt', content: 'x' }),
    }));
  });
});
