import { describe, it, expect } from 'vitest';
import { parseTimestamp } from './parseTimestamp';

describe('parseTimestamp', () => {
  it('parses HH:MM:SS.mmm', () => {
    expect(parseTimestamp('00:01:02.500')).toBe(62.5);
  });
  it('parses SRT comma decimal', () => {
    expect(parseTimestamp('00:00:04,000')).toBe(4);
  });
  it('parses MM:SS.mmm without hours', () => {
    expect(parseTimestamp('02:05.000')).toBe(125);
  });
});
