import { useRef, useState } from 'react';
import { useMeetingStore } from '../../store/meetingStore';

export function TranscriptPicker() {
  const inputRef = useRef<HTMLInputElement>(null);
  const parseFile = useMeetingStore(s => s.parseFile);
  const loadedFilename = useMeetingStore(s => s.loadedFilename);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('File too large (max 5 MB). Use a transcript excerpt.');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      await parseFile(file.name, text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    } finally {
      setBusy(false);
      // allow re-picking the same file
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all disabled:opacity-60"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--fg)',
        }}
      >
        {busy ? 'Extracting…' : loadedFilename ? 'Change transcript' : 'Load transcript'}
      </button>
      {loadedFilename && (
        <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
          {loadedFilename}
        </span>
      )}
      {!loadedFilename && !error && !busy && (
        <span className="text-xs" style={{ color: 'var(--fg-subtle)' }}>
          .vtt · .srt · .txt · .md — up to 5 MB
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
        accept=".vtt,.srt,.txt,.md,text/plain"
        className="hidden"
        onChange={onChange}
      />
    </div>
  );
}
