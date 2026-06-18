import type { Participant } from '../store/types';
import type { RiverToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { riverPalette } from '../viz/palettes';

// Cue phrases that signal a speaker is steering the conversation elsewhere.
const REDIRECT =
  /\b(actually|but wait|wait|no\b|hold on|let'?s switch|moving on|different (?:topic|direction|approach)|disagree|instead|push(?:ing)? back)\b/i;

export function extractRiver(
  utterances: Utterance[],
): { participants: Participant[]; tokens: RiverToken[] } {
  const participants: Participant[] = [];
  const seen = new Set<string>();
  for (const u of utterances) {
    if (seen.has(u.speaker)) continue;
    seen.add(u.speaker);
    participants.push({
      id: u.speaker,
      name: u.speaker,
      color: riverPalette.participants[participants.length % riverPalette.participants.length],
    });
  }

  const tokens: RiverToken[] = utterances.map((u, i) => {
    const prev = i > 0 ? utterances[i - 1] : null;
    let type: RiverToken['type'] = 'new';
    let target: string | undefined;

    if (i === 0) {
      type = 'new';
    } else if (prev!.speaker !== u.speaker) {
      type = REDIRECT.test(u.text) ? 'redirect' : 'build';
      target = `river-${prev!.index}`;
    } else if (REDIRECT.test(u.text)) {
      type = 'redirect'; // same-speaker self-correction; no cross-speaker target
    }

    const startSec = u.startSec ?? 0;
    const endSec = u.endSec ?? startSec + 1;

    return {
      id: `river-${u.index}`,
      kind: 'river',
      speaker: u.speaker,
      type,
      ...(target !== undefined ? { target } : {}),
      label: u.text.split(/\s+/).slice(0, 6).join(' '),
      startSec,
      endSec,
      isFinal: true,
      evidence: { sourceIndices: [u.index], quote: u.text },
      degraded: true,
    };
  });

  return { participants, tokens };
}
