import type { SourceContext, StreamToken } from '../sources/types';
import type { ParsedTranscript, Utterance } from '../intake/types';

export interface ExtractionResult {
  context: SourceContext;
  tokens: StreamToken[];
  utterances: Utterance[];
}

export interface TranscriptExtractor {
  extract(parsed: ParsedTranscript): ExtractionResult;
}
