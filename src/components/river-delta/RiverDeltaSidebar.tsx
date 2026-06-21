import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { getPalette } from '../../viz/palettes';
import { LegendKey } from '../shared/LegendKey';
import { riverLegend, riverLegendHeuristic } from '../shared/lensLegends';
import { DegradedBadge } from '../shared/DegradedBadge';
import { symbolPath } from '../../viz/encodings';
import { disciplineShares, disciplineLabel } from '../../overview/disciplines';

export function RiverDeltaSidebar() {
  const participants = useMeetingStore(s => s.participants);
  const participation = useMeetingStore(s => s.participation);
  const themeKey = useThemeKey();
  const palette = getPalette(themeKey);
  const heuristic = useMeetingStore(s => s.riverTokens.some(t => t.degraded));

  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider font-semibold mb-3" style={{ color: 'var(--fg-muted)' }}>
        Total vs. 2-min share
      </div>
      <div className="flex gap-3.5 mb-4 -mt-0.5">
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--fg-muted)' }}>
          <div className="w-3.5 h-[5px] rounded-sm" style={{ background: 'var(--fg-muted)', opacity: 0.4 }} />
          Total
        </div>
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--fg-muted)' }}>
          <div className="w-3.5 h-[5px] rounded-sm" style={{ background: 'var(--accent)' }} />
          Last 2 min
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-9">
      {participants.map((p, i) => {
        const total = participation.totalShare[p.id] || 0;
        const window = participation.windowShare[p.id] || 0;
        const color = palette.series[i % palette.series.length];
        // Momentum: is this speaker rising or fading vs. their whole-meeting share?
        const delta = window - total;
        const momentum = delta > 0.03 ? '↑' : delta < -0.03 ? '↓' : '→';
        const momentumColor = delta > 0.03
          ? 'var(--tl-status-healthy-fg)'
          : delta < -0.03
            ? 'var(--tl-status-stale-fg)'
            : 'var(--fg-subtle)';
        return (
          <div key={p.id} className="flex items-center gap-2 mb-2.5">
            <svg width={12} height={12} className="flex-shrink-0">
              <path d={symbolPath(i, 64)} transform="translate(6,6)" fill={color} />
            </svg>
            <div className="text-xs w-14 flex-shrink-0" style={{ color: 'var(--fg)' }}>
              {p.name}
            </div>
            <div className="flex-1 relative h-4">
              <div
                className="absolute top-0 left-0 h-[7px] rounded-sm transition-all duration-500"
                style={{ background: 'var(--fg-muted)', opacity: 0.4, width: `${Math.round(total * 100)}%` }}
              />
              <div
                className="absolute top-[9px] left-0 h-[7px] rounded-sm transition-all duration-500"
                style={{ background: 'var(--accent)', width: `${Math.round(window * 100)}%` }}
              />
            </div>
            <span
              className="text-xs font-medium w-3 text-center flex-shrink-0"
              style={{ color: momentumColor }}
              title={delta > 0.03 ? 'Rising' : delta < -0.03 ? 'Fading' : 'Steady'}
            >
              {momentum}
            </span>
          </div>
        );
      })}
      </div>
      {(() => {
        const byFn = disciplineShares(participants, participation.totalShare);
        if (!byFn.some(d => d.discipline !== 'untagged')) return null;
        return (
          <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[10px] uppercase tracking-wider font-semibold mb-1.5" style={{ color: 'var(--fg-muted)' }}>
              Floor by function
            </div>
            <div className="text-xs" style={{ color: 'var(--fg)' }}>
              {byFn.map(d => `${d.discipline === 'untagged' ? 'Untagged' : disciplineLabel(d.discipline)} ${d.pct}%`).join('  ·  ')}
            </div>
          </div>
        );
      })()}
      <LegendKey
        entries={heuristic ? riverLegendHeuristic : riverLegend}
        badge={heuristic ? <DegradedBadge /> : undefined}
      />
    </div>
  );
}
