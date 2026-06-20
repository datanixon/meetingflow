import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { getPalette } from '../../viz/palettes';
import { DegradedBadge } from '../shared/DegradedBadge';
import { LegendKey } from '../shared/LegendKey';
import { fractureLegend } from '../shared/lensLegends';
import { conceptDisciplines, disciplineLabel } from '../../overview/disciplines';

export function AlignmentMeter() {
  const conceptsState = useMeetingStore(s => s.conceptsState);
  const { snapshots, alignmentScore } = conceptsState;
  const degraded = useMeetingStore(s => s.fractureTokens.some(t => t.degraded));
  const participants = useMeetingStore(s => s.participants);
  const anyTagged = participants.some(p => p.discipline);
  const themeKey = useThemeKey();
  const states = getPalette(themeKey).states;

  const scoreColor = alignmentScore >= 70
    ? states.unified.stroke
    : alignmentScore >= 40
      ? states.bridged.stroke
      : states.fractured.stroke;

  const stateCounts = {
    unified: snapshots.filter(s => s.state === 'unified').length,
    fractured: snapshots.filter(s => s.state === 'fractured').length,
    bridged: snapshots.filter(s => s.state === 'bridged').length,
    merged: snapshots.filter(s => s.state === 'merged').length,
    resolved: snapshots.filter(s => s.state === 'resolved').length,
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--fg-muted)' }}>
          Shared Understanding
        </span>
        {degraded && <DegradedBadge />}
      </div>

      <div className="flex items-end gap-2 mb-4">
        <span className="text-3xl" style={{ color: scoreColor, fontFamily: 'var(--font-display)' }}>{alignmentScore}</span>
        <span className="text-xs pb-1" style={{ color: 'var(--fg-muted)' }}>/ 100</span>
      </div>

      <div className="h-2 rounded-full mb-4" style={{ background: 'var(--surface-2)' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${alignmentScore}%`, background: scoreColor }}
        />
      </div>

      <div className="space-y-2">
        {([
          { key: 'unified', label: 'Unified' },
          { key: 'fractured', label: 'Fractured' },
          { key: 'bridged', label: 'Bridged' },
          { key: 'merged', label: 'Merged' },
          { key: 'resolved', label: 'Resolved' },
        ] as const).map(({ key, label }) => {
          const color = states[key].stroke;
          return (
            <div key={key} className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{label}</span>
              <span className="text-xs font-medium" style={{ color }}>
                {stateCounts[key]}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: 'var(--fg-muted)' }}>
          Concepts
        </div>
        {snapshots.map(c => {
          const stateColor = states[c.state as keyof typeof states]?.stroke ?? 'var(--fg-muted)';
          const rawSplit = c.state === 'fractured' && anyTagged ? conceptDisciplines(c.fragments, participants) : null;
          const split = rawSplit && rawSplit.some(d => d.discipline !== 'untagged') ? rawSplit : null;
          return (
            <div key={c.id} className="mb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: stateColor }} />
                <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{c.label}</span>
                {!split && c.fragments.length > 0 && (
                  <span className="text-[9px]" style={{ color: 'var(--fg-muted)' }}>
                    {c.fragments.length} frags
                  </span>
                )}
              </div>
              {split && split.length > 0 && (
                <div className="text-[10px] mt-0.5 pl-3.5" style={{ color: 'var(--fg-muted)' }}>
                  {split
                    .map(d => `${d.discipline === 'untagged' ? 'untagged' : disciplineLabel(d.discipline).toLowerCase()} (${d.names.join(', ')})`)
                    .join('  ·  ')}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <LegendKey entries={fractureLegend} />
    </div>
  );
}
