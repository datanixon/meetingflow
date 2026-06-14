import { useMeetingStore } from '../../store/meetingStore';
import type { SourceMode } from '../../store/types';

const MODES: { value: SourceMode; label: string }[] = [
  { value: 'scenarios', label: 'Scenarios' },
  { value: 'file', label: 'File' },
  { value: 'live', label: 'Live Audio' },
];

export function Header() {
  const mode = useMeetingStore(s => s.mode);
  const setMode = useMeetingStore(s => s.setMode);
  const elapsedSec = useMeetingStore(s => s.elapsedSec);

  const mm = Math.floor(elapsedSec / 60).toString().padStart(2, '0');
  const ss = Math.floor(elapsedSec % 60).toString().padStart(2, '0');

  return (
    <header
      className="flex items-center justify-between px-8 py-4 border-b"
      style={{ borderColor: 'var(--shell-border)' }}
    >
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
          MeetingFlow
        </h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--shell-muted)' }}>
          Live meeting dynamics
        </p>
      </div>

      <div className="flex items-center gap-4">
        <span className="text-xs font-mono" style={{ color: 'var(--shell-muted)' }}>
          {mm}:{ss}
        </span>
        <div
          className="flex rounded-md overflow-hidden border"
          style={{ borderColor: 'var(--shell-border)' }}
        >
          {MODES.map((m, i) => (
            <button
              key={m.value}
              onClick={() => setMode(m.value)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${i > 0 ? 'border-l' : ''}`}
              style={{
                borderColor: 'var(--shell-border)',
                background: mode === m.value ? 'rgba(192,57,43,0.12)' : 'var(--shell-surface)',
                color: mode === m.value ? 'var(--shell-accent)' : 'var(--shell-muted)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
