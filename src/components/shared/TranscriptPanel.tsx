import { useRef, useEffect, useMemo } from 'react';
import { useMeetingStore } from '../../store/meetingStore';
import {
  buildScenarioTranscript,
  buildFileTranscript,
  type TranscriptEntry,
} from '../../transcript/buildTranscript';

function mmss(sec?: number): string {
  if (sec === undefined) return '';
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Live transcript that runs beside any lens during replay. Scenario mode shows the
// synthetic event log (merged emitted tokens); file mode shows the real utterances
// with the line(s) cited by the most-recent token highlighted. Click → showEvidence.
export function TranscriptPanel() {
  const mode = useMeetingStore(s => s.mode);
  const utterances = useMeetingStore(s => s.utterances);
  const participants = useMeetingStore(s => s.participants);
  const riverTokens = useMeetingStore(s => s.riverTokens);
  const pulseTokens = useMeetingStore(s => s.pulseTokens);
  const fractureTokens = useMeetingStore(s => s.fractureTokens);
  const showEvidence = useMeetingStore(s => s.showEvidence);

  // Merged emission stream, sorted by time. Last element = most recent token.
  const allTokens = useMemo(
    () => [...riverTokens, ...pulseTokens, ...fractureTokens].sort((a, b) => a.startSec - b.startSec),
    [riverTokens, pulseTokens, fractureTokens],
  );
  const currentToken = allTokens.length ? allTokens[allTokens.length - 1] : null;

  const isFile = mode === 'file' && utterances.length > 0;

  const entries = useMemo<TranscriptEntry[]>(
    () => (isFile
      ? buildFileTranscript(utterances, allTokens, currentToken)
      : buildScenarioTranscript(allTokens, participants)),
    [isFile, utterances, allTokens, currentToken, participants],
  );

  // Current line: file → last cited utterance; scenario → newest entry.
  const currentIdx = isFile
    ? entries.reduce((acc, e, i) => (e.cited ? i : acc), -1)
    : entries.length - 1;

  const currentRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentIdx, entries.length]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        className="text-[11px] uppercase tracking-wider font-semibold mb-2 px-1"
        style={{ color: 'var(--fg-muted)' }}
      >
        Transcript
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {entries.length === 0 && (
          <p className="text-xs px-1" style={{ color: 'var(--fg-muted)' }}>
            Transcript appears as replay plays.
          </p>
        )}
        {entries.map((e, i) => {
          const current = i === currentIdx;
          const clickable = !!e.token;
          return (
            <button
              key={e.key}
              ref={current ? currentRef : undefined}
              onClick={() => { if (e.token) showEvidence(e.token); }}
              disabled={!clickable}
              className="w-full text-left flex gap-2 py-1.5 px-2 rounded text-[12px] leading-snug mb-0.5 transition-colors"
              style={{
                background: current ? 'var(--surface-2)' : 'transparent',
                borderLeft: current ? '2px solid var(--accent)' : '2px solid transparent',
                color: current ? 'var(--fg)' : 'var(--fg-muted)',
                cursor: clickable ? 'pointer' : 'default',
              }}
            >
              {e.timeSec !== undefined && (
                <span className="font-mono text-[10px] pt-0.5 flex-shrink-0" style={{ opacity: 0.6 }}>
                  {mmss(e.timeSec)}
                </span>
              )}
              <span className="min-w-0">
                {e.speaker && <span className="font-semibold">{e.speaker} </span>}
                {e.tag && (
                  <span
                    className="text-[9px] px-1 py-0.5 rounded-full align-middle"
                    style={{ background: 'var(--surface)', color: 'var(--fg-subtle)' }}
                  >
                    {e.tag}
                  </span>
                )}
                <span className="block">{e.text}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
