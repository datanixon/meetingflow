import { describe, it, expect } from 'vitest';
import { buildFileResult } from './buildFileResult';

describe('buildFileResult', () => {
  it('parses + extracts a transcript into an ExtractionResult with the filename as title', () => {
    const result = buildFileResult(
      'standup.txt',
      'Alice: velocity means shipping the roadmap\nBob: velocity means roadmap quality',
    );
    expect(result.context.scenarioTitle).toBe('standup.txt');
    expect(result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(result.tokens.length).toBeGreaterThan(0);
    expect(result.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('throws a clear error when the transcript has no parseable content', () => {
    expect(() => buildFileResult('empty.txt', '   \n\n')).toThrow(/no transcript/i);
  });
});
