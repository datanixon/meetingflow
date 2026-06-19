export const DISAGREEMENT_CUES: ReadonlySet<string> = new Set([
  'but', 'however', 'actually', 'instead', 'rather',
  'disagree', 'differ', 'different', 'differently',
  'versus', 'vs', 'contrary', 'contradict', 'conflicting',
  'whereas', 'misunderstand',
]);

// True when the text contains any disagreement / redefinition cue word.
export function hasDisagreementCue(text: string): boolean {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .some(w => DISAGREEMENT_CUES.has(w));
}
