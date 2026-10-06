import { useRef, useState } from 'react';
import { useMeetingStore } from '../../store/meetingStore';
import { LiveAudioSource } from '../../sources/LiveAudioSource';
import { liveAudioAvailability } from '../../sources/liveAudioAvailability';

export function FilePicker() {
  const inputRef = useRef<HTMLInputElement>(null);
  const attachSource = useMeetingStore(s => s.attachSource);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const availability = liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: import.meta.env.VITE_DEEPGRAM_API_KEY });

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const apiKey = import.meta.env.VITE_DEEPGRAM_API_KEY;
    if (!apiKey) {
      setError('Set VITE_DEEPGRAM_API_KEY in .env.local to use live audio.');
      return;
    }
    setFilename(file.name);
    const src = new LiveAudioSource(file, apiKey);
    attachSource(src);
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => inputRef.current?.click()}
        disabled={!availability.enabled}
        aria-disabled={!availability.enabled}
        className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--fg)',
        }}
      >
        {filename ? 'Change audio' : 'Load audio file'}
      </button>
      {availability.note && (
        <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
          {availability.note}
        </span>
      )}
      {filename && (
        <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
          {filename}
        </span>
      )}
      {error && (
        <span className="text-xs" style={{ color: 'var(--tl-status-critical-fg)' }}>
          {error}
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/*"
        className="hidden"
        onChange={onChange}
      />
    </div>
  );
}
