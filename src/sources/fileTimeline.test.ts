import { describe, it, expect } from 'vitest';
import { dueUntil } from './fileTimeline';

describe('dueUntil', () => {
  const startSecs = [0, 1, 1, 3]; // seconds

  it('returns fromIndex when nothing is due yet', () => {
    expect(dueUntil(startSecs, 0, -1)).toBe(0);
  });

  it('emits all tokens whose startSec*1000 <= elapsedMs', () => {
    expect(dueUntil(startSecs, 0, 0)).toBe(1);      // only the t=0 token
    expect(dueUntil(startSecs, 0, 1000)).toBe(3);   // t=0 and both t=1 tokens
    expect(dueUntil(startSecs, 0, 5000)).toBe(4);   // all
  });

  it('advances only from the given index', () => {
    expect(dueUntil(startSecs, 3, 5000)).toBe(4);
    expect(dueUntil(startSecs, 4, 5000)).toBe(4);   // already past the end
  });
});
