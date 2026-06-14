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
