import { useMeetingStore } from '../../store/meetingStore';
import { fracturePalette } from '../../viz/palettes';
import { DegradedBadge } from '../shared/DegradedBadge';

const STATE_COLORS = {
  unified: fracturePalette.converge,
  fractured: '#a93226',
  bridged: fracturePalette.bridge,
  merged: '#8b4513',
  resolved: fracturePalette.highlight,
  absorbed: fracturePalette.muted,
} as const;

export function AlignmentMeter() {
  const conceptsState = useMeetingStore(s => s.conceptsState);
  const { snapshots, alignmentScore } = conceptsState;
  const degraded = useMeetingStore(s => s.fractureTokens.some(t => t.degraded));

  const scoreColor = alignmentScore >= 70
    ? STATE_COLORS.unified
    : alignmentScore >= 40
      ? STATE_COLORS.bridged
      : STATE_COLORS.fractured;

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
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: fracturePalette.muted }}>
          Shared Understanding
        </span>
        {degraded && <DegradedBadge />}
      </div>

      <div className="flex items-end gap-2 mb-4">
        <span className="text-3xl font-bold" style={{ color: scoreColor }}>{alignmentScore}</span>
        <span className="text-xs pb-1" style={{ color: fracturePalette.muted }}>/ 100</span>
      </div>

      <div className="h-2 rounded-full mb-4" style={{ background: fracturePalette.surface }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${alignmentScore}%`, background: scoreColor }}
        />
      </div>

      <div className="space-y-2">
        {([
          { key: 'unified', label: 'Unified', color: STATE_COLORS.unified },
          { key: 'fractured', label: 'Fractured', color: STATE_COLORS.fractured },
          { key: 'bridged', label: 'Bridged', color: STATE_COLORS.bridged },
          { key: 'merged', label: 'Merged', color: STATE_COLORS.merged },
          { key: 'resolved', label: 'Resolved', color: STATE_COLORS.resolved },
        ] as const).map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
            <span className="text-xs flex-1" style={{ color: fracturePalette.text }}>{label}</span>
            <span className="text-xs font-medium" style={{ color }}>
              {stateCounts[key]}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t" style={{ borderColor: fracturePalette.surface }}>
        <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: fracturePalette.muted }}>
          Concepts
        </div>
        {snapshots.map(c => {
          const stateColor = STATE_COLORS[c.state as keyof typeof STATE_COLORS] ?? fracturePalette.muted;
          return (
            <div key={c.id} className="flex items-center gap-2 mb-1.5">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: stateColor }} />
              <span className="text-xs flex-1" style={{ color: fracturePalette.text }}>{c.label}</span>
              {c.fragments.length > 0 && (
                <span className="text-[9px]" style={{ color: fracturePalette.muted }}>
                  {c.fragments.length} frags
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
