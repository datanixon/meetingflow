import type { Utterance } from './types';

// "Name: text" where the name side is short and word-limited, so a
// mid-sentence colon ("the plan is this: ship") is not mistaken for a speaker.
const SPEAKER_LINE = /^([^:\n]{1,40}):\s+(.+)$/;

export function parseText(content: string): Utterance[] {
  const lines = content.split(/\r?\n/);
  const utterances: Utterance[] = [];
  let current: Utterance | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') continue;
    if (/^#{1,6}\s/.test(line) || line.startsWith('>')) continue; // md headers / quotes

    const m = line.match(SPEAKER_LINE);
    if (m && m[1].trim().split(/\s+/).length <= 4) {
      current = { index: utterances.length, speaker: m[1].trim(), text: m[2].trim() };
      utterances.push(current);
    } else if (current) {
      current.text += ' ' + line;
    } else {
      current = { index: utterances.length, speaker: 'Unknown', text: line };
      utterances.push(current);
    }
  }

  return utterances;
}
