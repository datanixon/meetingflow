import { describe, it, expect } from 'vitest';
import { liveAudioAvailability, LIVE_AUDIO_LOCAL_NOTE } from './liveAudioAvailability';

describe('liveAudioAvailability', () => {
  it('is enabled with no note when a key is present', () => {
    expect(liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: 'dg_test' })).toEqual({ enabled: true, note: null });
  });

  it('is disabled with the local-only note when the key is undefined', () => {
    expect(liveAudioAvailability({})).toEqual({ enabled: false, note: LIVE_AUDIO_LOCAL_NOTE });
  });

  it('treats an empty or whitespace key as absent', () => {
    expect(liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: '' }).enabled).toBe(false);
    expect(liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: '   ' }).enabled).toBe(false);
  });

  it('the note tells the visitor what works here and what needs a key, without naming a vendor product as broken', () => {
    expect(LIVE_AUDIO_LOCAL_NOTE).toMatch(/Deepgram key/);
    expect(LIVE_AUDIO_LOCAL_NOTE).toMatch(/Scenarios|File/);
  });
});
