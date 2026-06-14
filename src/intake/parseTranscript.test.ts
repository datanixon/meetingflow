import { describe, it, expect } from 'vitest';
import { parseTranscript, detectFormat } from './parseTranscript';

describe('detectFormat', () => {
  it('detects by extension', () => {
    expect(detectFormat('a.vtt', '')).toBe('vtt');
    expect(detectFormat('a.srt', '')).toBe('srt');
    expect(detectFormat('a.md', '')).toBe('text');
    expect(detectFormat('a.txt', '')).toBe('text');
  });

  it('sniffs WEBVTT content when extension is unknown', () => {
    expect(detectFormat('blob', 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nhi')).toBe('vtt');
  });

  it('sniffs SRT content when extension is unknown', () => {
    expect(detectFormat('blob', '1\r\n00:00:00,000 --> 00:00:01,000\nhi')).toBe('srt');
  });
});

describe('parseTranscript', () => {
  it('synthesizes timing and lists speakers for text', () => {
    const out = parseTranscript('notes.md', 'Alice: one two three four five\nBob: six');
    expect(out.hasRealTiming).toBe(false);
    expect(out.speakers).toEqual(['Alice', 'Bob']);
    expect(out.utterances[0].startSec).toBe(0);
    expect(out.utterances[1].startSec).toBe(out.utterances[0].endSec);
    expect(out.utterances[1].startSec).toBeGreaterThan(0);
  });

  it('keeps real timing for vtt', () => {
    const out = parseTranscript('call.vtt', 'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n<v Alice>Hi');
    expect(out.hasRealTiming).toBe(true);
    expect(out.utterances[0].startSec).toBe(1);
    expect(out.speakers).toEqual(['Alice']);
  });
});
