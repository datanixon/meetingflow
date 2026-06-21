import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { getPalette } from '../../viz/palettes';
import { DegradedBadge } from '../shared/DegradedBadge';
import { LegendKey } from '../shared/LegendKey';
import { pulseLegend } from '../shared/lensLegends';
import { DRIFT_PENALTY_THRESHOLD } from '../../engine/thresholds';
import { PatternSwatch } from '../shared/PatternSwatch';
import { seriesPattern } from '../../viz/encodings';

// Per-scenario attention flag: fixation when one topic held dominant share.
function attentionFlag(dominantTopic?: string): {
  label: string;
  fg: string;
  bg: string;
  ring: string;
} {
  if (dominantTopic) {
    return {
      label: 'fixation',
      fg: 'var(--tl-status-degraded-fg)',
      bg: 'var(--tl-status-degraded-bg)',
      ring: 'var(--tl-status-degraded-ring)',
    };
  }
  return {
    label: 'balanced',
    fg: 'var(--tl-status-healthy-fg)',
    bg: 'var(--tl-status-healthy-bg)',
    ring: 'var(--tl-status-healthy-ring)',
  };
}

export function PulseLegend() {
  const topics = useMeetingStore(s => s.topics);
  const topicState = useMeetingStore(s => s.topicState);
  const degraded = useMeetingStore(s => s.pulseTokens.some(t => t.degraded));
  const themeKey = useThemeKey();
  const palette = getPalette(themeKey);

  const flag = attentionFlag(topicState.dominantTopic);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--fg-muted)' }}>
          Topics
        </span>
        {degraded && <DegradedBadge />}
      </div>

      <div
        className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full mb-3"
        style={{ color: flag.fg, background: flag.bg, border: `1px solid ${flag.ring}` }}
      >
        {flag.label}
      </div>

      <div className="grid grid-cols-2 gap-x-9 gap-y-2">
        {topics.map((t, i) => {
          const share = Math.round((topicState.shares[t.label] ?? 0) * 100);
          const color = palette.series[i % palette.series.length];
          return (
            <div key={t.id} className="flex items-center gap-2">
              <PatternSwatch kind={seriesPattern(i)} color={color} />
              <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{t.label}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
                {share}%
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="text-[10px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--fg-muted)' }}>
          Spread
        </div>
        <div className="text-xs" style={{ color: 'var(--fg)' }}>
          {Math.round(topicState.topicEntropy * 100)}% even across topics
        </div>
      </div>
      <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="text-[10px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--fg-muted)' }}>
          Drift
        </div>
        <div className="text-xs" style={{ color: 'var(--fg)' }}>
          {topicState.topicDrift > DRIFT_PENALTY_THRESHOLD ? 'Drifted across the session' : 'Stable'}
        </div>
      </div>
      <LegendKey entries={pulseLegend} />
    </div>
  );
}
