import { useMeetingStore } from '../../store/meetingStore';
import {
  floorLeaderboard, imbalanceVerdict,
  topicAllocation, fixationVerdict,
  unresolvedFractures, alignmentVerdict,
  representativeToken, trustSummary,
} from '../../overview/overviewData';
import { DegradedBadge } from '../shared/DegradedBadge';
import { disciplineShares, disciplineLabel } from '../../overview/disciplines';

function SectionHeader({ title, badge }: { title: string; badge?: boolean }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <h3 className="text-sm" style={{ fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>{title}</h3>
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

  const rowClass = 'w-full text-left flex items-center gap-3 py-2 px-2 rounded transition-colors hover:bg-[var(--bg)]';

  const leaderboard = floorLeaderboard(participants, participation);
  const allocation = topicAllocation(topics, topicState);
  const fractures = unresolvedFractures(conceptsState);
  const trust = trustSummary(participants, participation, topics, topicState, conceptsState, tokens);
  const grade = trust.grade.toLowerCase();

  // In heuristic mode (no LLM) the alignment-derived grade is keyword-frequency
  // noise — suppress the letter grade + the 0-100 alignment number and show a
  // qualitative read instead, so we don't manufacture false precision.
  const heuristic = pulseDegraded || fractureDegraded;
  const alignWord = trust.alignment >= 70 ? 'High' : trust.alignment >= 40 ? 'Mixed' : 'Low';

  return (
    <div className="h-full overflow-y-auto rounded-lg p-5" style={{ background: 'var(--surface)' }}>
      {/* Verdict band — always-dark "inverted pairing" surface */}
      <div
        className="flex items-center gap-6 rounded-xl px-7 py-5 mb-6"
        style={{ background: 'var(--band)', color: 'var(--band-fg)' }}
      >
        <span
          className="flex-shrink-0 rounded-full flex items-center justify-center"
          style={{
            width: 58, height: 58,
            background: heuristic ? 'var(--tl-status-degraded-bg)' : `var(--tl-grade-${grade}-bg)`,
            color: heuristic ? 'var(--tl-status-degraded-fg)' : `var(--tl-grade-${grade}-fg)`,
            border: heuristic ? '1px solid var(--tl-status-degraded-ring)' : 'none',
            fontFamily: 'var(--font-display)', fontSize: 30,
          }}
          title={heuristic ? 'Heuristic extraction — no LLM. No graded score.' : undefined}
        >
          {heuristic ? '≈' : trust.grade}
        </span>
        <div className="flex-1">
          <p className="leading-snug" style={{ fontFamily: 'var(--font-display)', fontSize: 21, maxWidth: '62ch' }}>
            {trust.verdict}
          </p>
          {heuristic && (
            <p className="text-[11px] mt-1.5" style={{ opacity: 0.75 }}>
              Heuristic read — no LLM. Directional, not a graded score.
            </p>
          )}
        </div>
        <div className="flex gap-6 flex-shrink-0">
          <Stat value={`${trust.topSharePct}%`} label="top floor share" />
          <Stat value={heuristic ? alignWord : `${trust.alignment}`} label="alignment" />
          <Stat value={`${trust.openFractures}`} label="open fractures" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* River */}
        <section>
          <SectionHeader title="Floor share" />
          <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>{imbalanceVerdict(participants, participation)}</p>
          {(() => {
            const byFn = disciplineShares(participants, participation.totalShare);
            if (!byFn.some(d => d.discipline !== 'untagged')) return null;
            return (
              <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>
                By function: {byFn.map(d => `${d.discipline === 'untagged' ? 'Untagged' : disciplineLabel(d.discipline)} ${d.pct}%`).join('  ·  ')}
              </p>
            );
          })()}
          {leaderboard.map(row => (
            <button key={row.id} className={rowClass} onClick={() => open(representativeToken({ kind: 'river', speaker: row.id }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: row.color }} />
              <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{row.name}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>{row.sharePct}%</span>
            </button>
          ))}
        </section>

        {/* Pulse */}
        <section>
          <SectionHeader title="Topic attention" badge={pulseDegraded} />
          <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>{fixationVerdict(topics, topicState)}</p>
          {allocation.map(row => (
            <button key={row.label} className={rowClass} onClick={() => open(representativeToken({ kind: 'pulse', topic: row.label }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: row.color }} />
              <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{row.label}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>{row.sharePct}%</span>
            </button>
          ))}
        </section>

        {/* Fracture */}
        <section>
          <SectionHeader title="Shared understanding" badge={fractureDegraded} />
          <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>{alignmentVerdict(conceptsState.alignmentScore)}</p>
          {fractures.length === 0 && (
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>No unresolved fractures.</p>
          )}
          {fractures.map(c => (
            <button key={c.id} className={rowClass} onClick={() => open(representativeToken({ kind: 'fracture', concept: c.label }, tokens))}>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: 'var(--tl-status-critical-fg)' }} />
              <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{c.label}</span>
              <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>{c.fragments.length} frags</span>
            </button>
          ))}
        </section>
      </div>

      {/* Trust line */}
      <p className="text-[12px] mt-6 flex items-center gap-2" style={{ color: 'var(--fg-muted)' }}>
        <span
          className="inline-block w-1.5 h-1.5 rounded-full"
          style={{ background: trust.droppedCount === 0 ? 'var(--tl-status-healthy-fg)' : 'var(--tl-status-critical-fg)' }}
        />
        All {trust.flagCount} flags in this read are evidence-linked. {trust.droppedCount} dropped — every row above opens its cited line.
      </p>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>{value}</div>
      <div className="text-[11px]" style={{ opacity: 0.7 }}>{label}</div>
    </div>
  );
}
