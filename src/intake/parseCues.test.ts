import { describe, it, expect } from 'vitest';
import { parseCues } from './parseCues';

const VTT = `WEBVTT

NOTE recorded by bot

00:00:01.000 --> 00:00:04.000
<v Alice>Hello team

00:00:05.000 --> 00:00:08.000
Bob: Hi Alice`;

const SRT = `1
00:00:01,000 --> 00:00:04,000
Alice: Hello team

2
00:00:05,000 --> 00:00:08,000
Bob: Hi Alice`;

describe('parseCues', () => {
  it('parses VTT voice tags and colon speakers with timing', () => {
    expect(parseCues(VTT)).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team', startSec: 1, endSec: 4 },
      { index: 1, speaker: 'Bob', text: 'Hi Alice', startSec: 5, endSec: 8 },
    ]);
  });

  it('parses SRT numbered blocks with comma timestamps', () => {
    expect(parseCues(SRT)).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team', startSec: 1, endSec: 4 },
      { index: 1, speaker: 'Bob', text: 'Hi Alice', startSec: 5, endSec: 8 },
    ]);
  });

  it('joins a multi-line cue body with a space', () => {
    const src = `00:00:01.000 --> 00:00:04.000\nAlice: Hello\ncontinued here`;
    const out = parseCues(src);
    expect(out[0].speaker).toBe('Alice');
    expect(out[0].text).toBe('Hello continued here');
  });

  it('strips residual markup and defaults unknown speakers', () => {
    const out = parseCues('00:00:00.000 --> 00:00:02.000\n<i>just words</i>');
    expect(out).toEqual([
      { index: 0, speaker: 'Unknown', text: 'just words', startSec: 0, endSec: 2 },
    ]);
  });
});
