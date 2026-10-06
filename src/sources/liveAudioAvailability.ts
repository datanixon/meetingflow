// Live Audio streams a local audio file to Deepgram and needs a key that would
// ship in the client bundle. The deployed site sets no key, so the mode renders
// disabled with this note. Locally, .env.local turns it on.

export const LIVE_AUDIO_LOCAL_NOTE =
  'Live audio runs locally with a Deepgram key. Scenarios and File work here without one.';

export function liveAudioAvailability(env: { VITE_DEEPGRAM_API_KEY?: string | undefined }): {
  enabled: boolean;
  note: string | null;
} {
  const key = env.VITE_DEEPGRAM_API_KEY?.trim();
  return key ? { enabled: true, note: null } : { enabled: false, note: LIVE_AUDIO_LOCAL_NOTE };
}
