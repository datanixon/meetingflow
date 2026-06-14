import { describe, it, expect } from 'vitest';
import { parseText } from './parseText';

describe('parseText', () => {
  it('parses speaker-prefixed lines', () => {
    const out = parseText('Alice: Hello team\nBob: Hi Alice');
    expect(out).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team' },
      { index: 1, speaker: 'Bob', text: 'Hi Alice' },
    ]);
  });

  it('appends continuation lines to the current utterance', () => {
    const out = parseText('Alice: Hello\nteam how are you');
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe('Hello team how are you');
  });

  it('ignores markdown headers and blank lines', () => {
    const out = parseText('# Meeting\n\nAlice: Hi');
    expect(out).toEqual([{ index: 0, speaker: 'Alice', text: 'Hi' }]);
  });

  it('labels leading text with no speaker as Unknown', () => {
    const out = parseText('rambling intro\nBob: Hi');
    expect(out[0]).toEqual({ index: 0, speaker: 'Unknown', text: 'rambling intro' });
  });

  it('does not treat a mid-sentence colon as a speaker', () => {
    const out = parseText('Alice: the plan is this: ship it');
    expect(out).toHaveLength(1);
    expect(out[0].speaker).toBe('Alice');
    expect(out[0].text).toBe('the plan is this: ship it');
  });

  it('appends continuation lines to an Unknown-speaker utterance', () => {
    const out = parseText('rambling\ncontinued');
    expect(out).toHaveLength(1);
    expect(out[0]).toEqual({ index: 0, speaker: 'Unknown', text: 'rambling continued' });
  });

  it('handles CRLF line endings', () => {
    const out = parseText('Alice: Hello\r\nBob: Hi');
    expect(out).toHaveLength(2);
  });
});
