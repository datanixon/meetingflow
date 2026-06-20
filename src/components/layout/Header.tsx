import { useMeetingStore } from '../../store/meetingStore';
import { useThemeStore, type ThemeBrand } from '../../store/themeStore';
import type { SourceMode } from '../../store/types';

const MODES: { value: SourceMode; label: string }[] = [
  { value: 'scenarios', label: 'Scenarios' },
  { value: 'file', label: 'File' },
  { value: 'live', label: 'Live Audio' },
];

const BRANDS: { value: ThemeBrand; label: string }[] = [
  { value: 'tl', label: 'Truth Layer' },
  { value: 'neutral', label: 'Neutral' },
];

// The Horizon mark: a circle bisected by a horizon line, bottom half filled,
// the line extending past each edge. Single-color, inherits the ink token.
function HorizonMark() {
  return (
    <svg viewBox="-9 7 118 86" width="26" height="19" style={{ display: 'block', color: 'var(--fg)' }} aria-hidden>
      <defs>
        <clipPath id="mf-horizon">
          <rect x="-9" y="50" width="118" height="43" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="42" fill="currentColor" clipPath="url(#mf-horizon)" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="1.512" />
      <line x1="-7.96" y1="50" x2="107.96" y2="50" stroke="currentColor" strokeWidth="2.016" strokeLinecap="round" />
    </svg>
  );
}

export function Header() {
  const mode = useMeetingStore(s => s.mode);
  const setMode = useMeetingStore(s => s.setMode);
  const elapsedSec = useMeetingStore(s => s.elapsedSec);
  const source = useMeetingStore(s => s.source);
  const scenarioTitle = useMeetingStore(s => s.scenarioTitle);
  const loadedFilename = useMeetingStore(s => s.loadedFilename);
  const setAboutOpen = useMeetingStore(s => s.setAboutOpen);

  const brand = useThemeStore(s => s.brand);
  const themeMode = useThemeStore(s => s.mode);
  const setBrand = useThemeStore(s => s.setBrand);
  const toggleMode = useThemeStore(s => s.toggleMode);

  const mm = Math.floor(elapsedSec / 60).toString().padStart(2, '0');
  const ss = Math.floor(elapsedSec % 60).toString().padStart(2, '0');

  // Loaded-source chip: which transcript / scenario is in play.
  const loadedSource = source ? (loadedFilename ?? scenarioTitle) : null;

  return (
    <header
      className="border-b"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="mx-auto w-full max-w-[1200px] flex items-center justify-between px-8 py-4">
      <div className="flex items-center gap-3">
        <HorizonMark />
        <div>
          <h1 className="text-xl" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, letterSpacing: '-0.005em', color: 'var(--fg)' }}>
            MeetingFlow
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
            Meeting dynamics, after the fact
          </p>
        </div>
        {loadedSource && (
          <span
            className="ml-2 inline-flex items-center max-w-[220px] truncate text-[11px] font-medium px-2.5 py-1 rounded-full"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--fg-muted)' }}
            title={loadedSource}
          >
            {loadedSource}
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <button
          onClick={() => setAboutOpen(true)}
          className="text-xs font-medium transition-colors"
          style={{ color: 'var(--fg-muted)' }}
        >
          How I built this
        </button>
        {source && (
          <span className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }} title="Replay position">
            {mm}:{ss}
          </span>
        )}

        {/* Source mode */}
        <div
          className="flex rounded-md overflow-hidden border"
          style={{ borderColor: 'var(--border)' }}
        >
          {MODES.map((m, i) => (
            <button
              key={m.value}
              onClick={() => setMode(m.value)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${i > 0 ? 'border-l' : ''}`}
              style={{
                borderColor: 'var(--border)',
                background: mode === m.value ? 'var(--surface-2)' : 'var(--surface)',
                color: mode === m.value ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Theme brand */}
        <div
          className="flex rounded-md overflow-hidden border"
          style={{ borderColor: 'var(--border)' }}
        >
          {BRANDS.map((b, i) => (
            <button
              key={b.value}
              onClick={() => setBrand(b.value)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${i > 0 ? 'border-l' : ''}`}
              style={{
                borderColor: 'var(--border)',
                background: brand === b.value ? 'var(--surface-2)' : 'var(--surface)',
                color: brand === b.value ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Light / dark toggle */}
        <button
          onClick={toggleMode}
          aria-label={themeMode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          title={themeMode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          className="flex items-center justify-center rounded-md border w-8 h-8 transition-colors"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
        >
          {themeMode === 'light' ? (
            // moon
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            // sun
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          )}
        </button>
      </div>
      </div>
    </header>
  );
}
