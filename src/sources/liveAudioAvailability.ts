// Live Audio streams a local audio file to Deepgram and needs a key that would
// ship in the client bundle. The deployed site sets no key, so the mode renders
// disabled with this note and a placeholder that points at the other modes.
// Locally, .env.local turns it on.

export const LIVE_AUDIO_LOCAL_NOTE =
  'Live audio runs locally with a Deepgram key. Scenarios and File work here without one.';

export const LIVE_AUDIO_LOCAL_PLACEHOLDER = 'Live audio is local only here. Pick Scenarios or File to start.';

export const LIVE_AUDIO_READY_PLACEHOLDER = 'Load an audio file to start';

export function liveAudioAvailability(env: { VITE_DEEPGRAM_API_KEY?: string | undefined }): {
  enabled: boolean;
  note: string | null;
  placeholder: string;
} {
  const key = env.VITE_DEEPGRAM_API_KEY?.trim();
  return key
    ? { enabled: true, note: null, placeholder: LIVE_AUDIO_READY_PLACEHOLDER }
    : { enabled: false, note: LIVE_AUDIO_LOCAL_NOTE, placeholder: LIVE_AUDIO_LOCAL_PLACEHOLDER };
}
