import type { Utterance } from './types';
import { parseTimestamp } from './parseTimestamp';

const STAMP = '(\\d{1,2}:\\d{2}:\\d{2}[.,]\\d{3}|\\d{1,2}:\\d{2}[.,]\\d{3})';
const TIMING = new RegExp(`${STAMP}\\s*-->\\s*${STAMP}`);
const VOICE = /<v\s+([^>]+)>/i;

// Handles both WEBVTT and SRT: split into blank-line blocks, find the timing
// line in each block, take following lines as text, derive speaker.
export function parseCues(content: string): Utterance[] {
  const blocks = content.split(/\r?\n\r?\n/);
  const utterances: Utterance[] = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].toUpperCase().startsWith('WEBVTT')) continue;
    if (lines[0].toUpperCase().startsWith('NOTE')) continue;

    const timingLine = lines.find(l => TIMING.test(l));
    if (!timingLine) continue;
    const tm = timingLine.match(TIMING)!;
    const startSec = parseTimestamp(tm[1]);
    const endSec = parseTimestamp(tm[2]);

    const rawText = lines.slice(lines.indexOf(timingLine) + 1).join(' ');
    if (!rawText) continue;

    let speaker = 'Unknown';
    let text = rawText;
    const v = rawText.match(VOICE);
    if (v) {
      speaker = v[1].trim();
      text = rawText.replace(VOICE, '');
    } else {
      const colon = rawText.match(/^([^:]{1,40}):\s+(.+)$/);
      if (colon && colon[1].trim().split(/\s+/).length <= 4) {
        speaker = colon[1].trim();
        text = colon[2];
      }
    }

    text = text.replace(/<[^>]+>/g, '').trim();
    utterances.push({ index: utterances.length, speaker, text, startSec, endSec });
  }

  return utterances;
}
