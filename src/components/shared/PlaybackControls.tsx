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

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={stop}
        disabled={disabled}
        className="w-8 h-8 rounded flex items-center justify-center text-sm border transition-colors disabled:opacity-30"
        style={{
          background: 'var(--shell-surface)',
          borderColor: 'var(--shell-border)',
          color: 'var(--shell-muted)',
        }}
        title="Stop"
      >
        &#9632;
      </button>

      <button
        onClick={() => playing ? pause() : play()}
        disabled={disabled}
        className="w-9 h-9 rounded-full flex items-center justify-center text-base transition-colors disabled:opacity-30"
        style={{
          background: 'var(--shell-accent)',
          color: '#fff',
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
              background: 'var(--shell-surface)',
              borderColor: playSpeed === s ? 'var(--shell-accent)' : 'var(--shell-border)',
              color: playSpeed === s ? 'var(--shell-accent)' : 'var(--shell-muted)',
            }}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}
