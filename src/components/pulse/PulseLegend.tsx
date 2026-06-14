import { useMeetingStore } from '../../store/meetingStore';
import { DegradedBadge } from '../shared/DegradedBadge';

export function PulseLegend() {
  const topics = useMeetingStore(s => s.topics);
  const topicState = useMeetingStore(s => s.topicState);
  const degraded = useMeetingStore(s => s.pulseTokens.some(t => t.degraded));

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--shell-muted)' }}>
          Topics
        </span>
        {degraded && <DegradedBadge />}
      </div>
      <div className="flex flex-col gap-2">
        {topics.map(t => {
          const share = Math.round((topicState.shares[t.label] ?? 0) * 100);
          return (
            <div key={t.id} className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-sm flex-shrink-0"
                style={{ background: t.color }}
              />
              <span className="text-xs flex-1" style={{ color: 'var(--shell-text)' }}>{t.label}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--shell-muted)' }}>
                {share}%
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--shell-border)' }}>
        <div className="text-[10px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--shell-muted)' }}>
          Drift
        </div>
        <div className="text-xs" style={{ color: 'var(--shell-text)' }}>
          {topicState.driftScore === 0 ? 'Stable' : 'Drifted from opening topic'}
        </div>
      </div>
    </div>
  );
}
