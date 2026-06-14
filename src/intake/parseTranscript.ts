import type { ParsedTranscript, Utterance } from './types';
import { parseText } from './parseText';
import { parseCues } from './parseCues';
import { synthesizeTiming } from './synthesizeTiming';

export type TranscriptFormat = 'vtt' | 'srt' | 'text';

export function detectFormat(filename: string, content: string): TranscriptFormat {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'vtt') return 'vtt';
  if (ext === 'srt') return 'srt';
  if (ext === 'txt' || ext === 'md') return 'text';

  // Sniff when extension is unhelpful.
  if (/^﻿?WEBVTT/.test(content)) return 'vtt';
  if (/\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(content)) return 'srt';
  return 'text';
}

export function parseTranscript(filename: string, content: string): ParsedTranscript {
  const format = detectFormat(filename, content);
  let utterances: Utterance[] =
    format === 'text' ? parseText(content) : parseCues(content);

  const hasRealTiming = utterances.some(u => u.startSec !== undefined);
  if (!hasRealTiming) utterances = synthesizeTiming(utterances);

  const speakers: string[] = [];
  for (const u of utterances) {
    if (!speakers.includes(u.speaker)) speakers.push(u.speaker);
  }

  return { utterances, speakers, hasRealTiming };
}
