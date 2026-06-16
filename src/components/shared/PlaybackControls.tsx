import { useEffect } from 'react';
import { useMeetingStore } from '../../store/meetingStore';

export function PlaybackControls() {
  const playing = useMeetingStore(s => s.playing);
  const playSpeed = useMeetingStore(s => s.playSpeed);
  const source = useMeetingStore(s => s.source);
  const play = useMeetingStore(s => s.play);
  const pause = useMeetingStore(s => s.pause);
  const stop = useMeetingStore(s => s.stop);
  const setSpeed = useMeetingStore(s => s.setSpeed);

  const speeds = [0.5, 1, 2];
  const disabled = !source;

  // Space toggles play/pause, unless the user is typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      if (!source) return;
      e.preventDefault();
      if (playing) pause(); else play();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [source, playing, play, pause]);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={stop}
        disabled={disabled}
        className="w-8 h-8 rounded flex items-center justify-center text-sm border transition-colors disabled:opacity-30"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--fg-muted)',
        }}
        title="Stop"
      >
        &#9632;
      </button>

      <button
        onClick={() => playing ? pause() : play()}
        disabled={disabled}
        title={playing ? 'Pause (space)' : 'Play (space)'}
        className="w-9 h-9 rounded-full flex items-center justify-center text-base transition-colors disabled:opacity-30"
        style={{
          background: 'var(--band)',
          color: 'var(--accent)',
          border: '1px solid var(--accent)',
          boxShadow: '0 0 0 2px var(--surface)',
        }}
      >
        {playing ? '\u275A\u275A' : '\u25B6'}
      </button>

      <div className="flex gap-1 ml-2">
        {speeds.map(s => (
          <button
            key={s}
            onClick={() => setSpeed(s)}
            disabled={disabled}
            className="px-2.5 py-1 rounded text-[11px] font-medium border transition-colors disabled:opacity-30"
            style={{
              background: 'var(--surface)',
              borderColor: playSpeed === s ? 'var(--accent)' : 'var(--border)',
              color: playSpeed === s ? 'var(--accent)' : 'var(--fg-muted)',
            }}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}
