import type { Discipline } from '../store/types';

export interface Utterance {
  index: number;
  speaker: string;
  text: string;
  startSec?: number;
  endSec?: number;
}

export interface ParsedTranscript {
  utterances: Utterance[];
  speakers: string[];      // distinct speakers, in order of first appearance
  hasRealTiming: boolean;  // true when source carried timestamps (VTT/SRT)
}

// A set of raw speaker labels judged to be the same person, resolving to one
// canonical display name. Produced by suggestAliases, edited in the review UI.
export interface SpeakerGroup {
  canonical: string;
  members: string[];
}

// The user's confirmed speaker decisions, applied by normalizeUtterances before
// extraction. `canonicalOf` renames raw labels; `excluded` drops them entirely.
export interface NormalizationPlan {
  canonicalOf: Record<string, string>;
  excluded: string[];
  disciplines?: Record<string, Discipline>;
}
