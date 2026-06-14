import type { SourceContext, StreamToken } from '../sources/types';
import type { ParsedTranscript } from '../intake/types';

export interface ExtractionResult {
  context: SourceContext;
  tokens: StreamToken[];
}

export interface TranscriptExtractor {
  extract(parsed: ParsedTranscript): ExtractionResult;
}
