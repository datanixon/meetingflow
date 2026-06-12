import { useMeetingStore } from '../../store/meetingStore';
import { riverPalette } from '../../viz/palettes';

export function RiverDeltaSidebar() {
  const participants = useMeetingStore(s => s.participants);
  const participation = useMeetingStore(s => s.participation);

  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider font-semibold mb-3" style={{ color: riverPalette.muted }}>
        Total vs. 2-min share
      </div>
      <div className="flex gap-3.5 mb-4 -mt-0.5">
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: riverPalette.muted }}>
          <div className="w-3.5 h-[5px] rounded-sm" style={{ background: riverPalette.muted }} />
          Total
        </div>
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: riverPalette.muted }}>
          <div className="w-3.5 h-[5px] rounded-sm" style={{ background: riverPalette.highlight }} />
          Last 2 min
        </div>
      </div>

      {participants.map(p => {
        const total = participation.totalShare[p.id] || 0;
        const window = participation.windowShare[p.id] || 0;
        return (
          <div key={p.id} className="flex items-center gap-2 mb-2.5">
            <div
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: p.color }}
            />
            <div className="text-xs w-14 flex-shrink-0" style={{ color: riverPalette.text }}>
              {p.name}
            </div>
            <div className="flex-1 relative h-4">
              <div
                className="absolute top-0 left-0 h-[7px] rounded-sm transition-all duration-500"
                style={{ background: riverPalette.muted, width: `${Math.round(total * 100)}%` }}
              />
              <div
                className="absolute top-[9px] left-0 h-[7px] rounded-sm transition-all duration-500"
                style={{ background: riverPalette.highlight, width: `${Math.round(window * 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
