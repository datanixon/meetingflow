import { describe, it, expect } from 'vitest';
import type { Utterance } from './types';
import { synthesizeTiming } from './synthesizeTiming';

describe('synthesizeTiming', () => {
  it('assigns sequential timing from word counts at 2.5 words/sec', () => {
    const out = synthesizeTiming([
      { index: 0, speaker: 'A', text: 'one two three four five' }, // 5 words -> 2s
      { index: 1, speaker: 'B', text: 'six' },                     // 1 word  -> min 1s
    ]);
    expect(out[0].startSec).toBe(0);
    expect(out[0].endSec).toBe(2);
    expect(out[1].startSec).toBe(2);
    expect(out[1].endSec).toBe(3);
  });

  it('does not mutate the input array', () => {
    const input: Utterance[] = [{ index: 0, speaker: 'A', text: 'hi there' }];
    synthesizeTiming(input);
    expect(input[0].startSec).toBeUndefined();
  });
});
