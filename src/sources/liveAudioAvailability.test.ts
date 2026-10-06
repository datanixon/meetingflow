import { describe, it, expect } from 'vitest';
import { liveAudioAvailability, LIVE_AUDIO_LOCAL_NOTE } from './liveAudioAvailability';

describe('liveAudioAvailability', () => {
  it('is enabled with no note when a key is present', () => {
    const on = liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: 'dg_test' });
    expect(on.enabled).toBe(true);
    expect(on.note).toBeNull();
  });

  it('is disabled with the local-only note when the key is undefined', () => {
    const off = liveAudioAvailability({});
    expect(off.enabled).toBe(false);
    expect(off.note).toBe(LIVE_AUDIO_LOCAL_NOTE);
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

describe('liveAudioAvailability placeholder', () => {
  it('tells a visitor without a key to use the other modes instead of asking for a file', () => {
    const off = liveAudioAvailability({});
    expect(off.placeholder).toMatch(/Scenarios|File/);
    expect(off.placeholder).not.toMatch(/Load an audio file/);
  });

  it('asks for a file when the key is present', () => {
    expect(liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: 'dg_test' }).placeholder).toBe('Load an audio file to start');
  });
});
