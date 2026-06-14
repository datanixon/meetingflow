import type { Utterance } from './types';

const WORDS_PER_SEC = 2.5;

// Assigns a believable timeline to untimed utterances from word counts.
// Each utterance lasts at least 1 second.
export function synthesizeTiming(utterances: Utterance[]): Utterance[] {
  let cursor = 0;
  return utterances.map(u => {
    const words = u.text.split(/\s+/).filter(Boolean).length;
    const dur = Math.max(1, words / WORDS_PER_SEC);
    const startSec = cursor;
    const endSec = cursor + dur;
    cursor = endSec;
    return { ...u, startSec, endSec };
  });
}
