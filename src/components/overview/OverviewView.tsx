import { useMeetingStore } from '../../store/meetingStore';
import {
  floorLeaderboard, imbalanceVerdict,
  topicAllocation, fixationVerdict,
  unresolvedFractures, alignmentVerdict,
  representativeToken,
} from '../../overview/overviewData';
import { DegradedBadge } from '../shared/DegradedBadge';

function SectionHeader({ title, badge }: { title: string; badge?: boolean }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <h3 className="text-sm" style={{ fontFamily: 'var(--font-display)', color: 'var(--shell-text)' }}>{title}</h3>
      {badge && <DegradedBadge />}
    </div>
  );
}

// Post-run summary across all three lenses. Reads the final calculator state and
// renders evidence-linked rows: clicking a row opens the transcript drawer at
// the cited source lines.
export function OverviewView() {
  const participants = useMeetingStore(s => s.participants);
  const participation = useMeetingStore(s => s.participation);
  const topics = useMeetingStore(s => s.topics);
  const topicState = useMeetingStore(s => s.topicState);
  const conceptsState = useMeetingStore(s => s.conceptsState);
  const riverTokens = useMeetingStore(s => s.riverTokens);
  const pulseTokens = useMeetingStore(s => s.pulseTokens);
  const fractureTokens = useMeetingStore(s => s.fractureTokens);
  const showEvidence = useMeetingStore(s => s.showEvidence);

  const tokens = { river: riverTokens, pulse: pulseTokens, fracture: fractureTokens };
  const pulseDegraded = pulseTokens.some(t => t.degraded);
  const fractureDegraded = fractureTokens.some(t => t.degraded);

  const open = (token: ReturnType<typeof representativeToken>) => {
    if (token) showEvidence(token);
  };

  const rowClass = 'w-full text-left flex items-center gap-3 py-2 px-2 rounded transition-colors hover:bg-[var(--shell-surface)]';

  const leaderboard = floorLeaderboard(participants, participation);
  const allocation = topicAllocation(topics, topicState);
  const fractures = unresolvedFractures(conceptsState);

  return (
    <div className="h-full overflow-y-auto rounded-lg p-5" style={{ background: 'var(--shell-surface)' }}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* River */}
        <section>
          <SectionHeader title="Floor share" />
          <p className="text-[12px] mb-3" style={{ color: 'var(--shell-muted)' }}>{imbalanceVerdict(participants, participation)}</p>
          {leaderboard.map(row => (
            <button key={row.id} className={rowClass} onClick={() => open(representativeToken({ kind: 'river', speaker: row.id }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: row.color }} />
              <span className="text-xs flex-1" style={{ color: 'var(--shell-text)' }}>{row.name}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--shell-muted)' }}>{row.sharePct}%</span>
            </button>
          ))}
        </section>

        {/* Pulse */}
        <section>
          <SectionHeader title="Topic attention" badge={pulseDegraded} />
          <p className="text-[12px] mb-3" style={{ color: 'var(--shell-muted)' }}>{fixationVerdict(topics, topicState)}</p>
          {allocation.map(row => (
            <button key={row.label} className={rowClass} onClick={() => open(representativeToken({ kind: 'pulse', topic: row.label }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: row.color }} />
              <span className="text-xs flex-1" style={{ color: 'var(--shell-text)' }}>{row.label}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--shell-muted)' }}>{row.sharePct}%</span>
            </button>
          ))}
        </section>

        {/* Fracture */}
        <section>
          <SectionHeader title="Shared understanding" badge={fractureDegraded} />
          <p className="text-[12px] mb-3" style={{ color: 'var(--shell-muted)' }}>{alignmentVerdict(conceptsState.alignmentScore)}</p>
          {fractures.length === 0 && (
            <p className="text-xs" style={{ color: 'var(--shell-muted)' }}>No unresolved fractures.</p>
          )}
          {fractures.map(c => (
            <button key={c.id} className={rowClass} onClick={() => open(representativeToken({ kind: 'fracture', concept: c.label }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: 'var(--shell-accent)' }} />
              <span className="text-xs flex-1" style={{ color: 'var(--shell-text)' }}>{c.label}</span>
              <span className="text-[10px]" style={{ color: 'var(--shell-muted)' }}>{c.fragments.length} frags</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
