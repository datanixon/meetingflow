import type { SpeakerGroup } from './types';

const norm = (s: string) => s.trim().toLowerCase();

// True when `a` is a whole-word prefix of `b` (or equal): "john" matches
// "john smith" (next char is a space) but "jo" does not match "john".
function isWordPrefix(a: string, b: string): boolean {
  if (a === b) return true;
  if (!b.startsWith(a)) return false;
  return b[a.length] === ' ';
}

// Two labels likely name the same person when one's normalized form is a
// word-boundary prefix of the other. Conservative on purpose — false merges are
// worse than misses (the user can still merge by hand in the review).
function likelySame(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  return na.length <= nb.length ? isWordPrefix(na, nb) : isWordPrefix(nb, na);
}

// Groups likely-duplicate speaker labels. Greedy, order-stable: each speaker
// joins the first existing group it matches, else starts its own. Canonical =
// the longest member (ties keep the earliest).
export function suggestAliases(speakers: string[]): SpeakerGroup[] {
  const groups: SpeakerGroup[] = [];

  for (const speaker of speakers) {
    const group = groups.find(g => g.members.some(m => likelySame(m, speaker)));
    if (group) {
      group.members.push(speaker);
      if (speaker.length > group.canonical.length) group.canonical = speaker;
    } else {
      groups.push({ canonical: speaker, members: [speaker] });
    }
  }

  return groups;
}
