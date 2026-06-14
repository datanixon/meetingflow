import type { Utterance } from '../intake/types';

export interface CitedLine {
  utterance: Utterance;
  cited: boolean;
}

// Maps the full transcript to rows, flagging which utterances a flag cites
// (by Utterance.index). The drawer renders every line and highlights the cited
// ones, so the user sees evidence in its surrounding context.
export function citedLineRows(utterances: Utterance[], sourceIndices: number[]): CitedLine[] {
  const cited = new Set(sourceIndices);
  return utterances.map(u => ({ utterance: u, cited: cited.has(u.index) }));
}
