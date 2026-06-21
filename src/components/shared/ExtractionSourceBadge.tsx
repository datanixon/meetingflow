import { useMeetingStore } from '../../store/meetingStore';

// Always-on indicator (shown in the shared title block, so it sits above every
// lens + the overview) telling you HOW the loaded data was produced. Driven by
// store.extractionKind, which is decided once at extraction time — so it's
// stable from the moment a source loads, not only after replay finishes.
export function ExtractionSourceBadge() {
  const mode = useMeetingStore(s => s.mode);
  const source = useMeetingStore(s => s.source);
  const extractionKind = useMeetingStore(s => s.extractionKind);

  if (!source) return null;

  let label: string;
  let tone: 'good' | 'degraded' | 'neutral';
  let title: string;

  if (mode === 'file') {
    if (extractionKind === 'llm') {
      label = 'LLM · server';
      tone = 'good';
      title = 'Pulse/Fracture extracted by the LLM via the extraction server.';
    } else {
      label = 'Heuristic · no LLM';
      tone = 'degraded';
      title =
        'Pulse/Fracture came from the offline heuristic (no LLM). Run the server with an ANTHROPIC_API_KEY and set VITE_EXTRACT_URL to upgrade.';
    }
  } else if (mode === 'live') {
    label = 'Live audio · River only';
    tone = 'neutral';
    title = 'Streamed from audio (Deepgram). Only River Delta is populated.';
  } else {
    label = 'Demo scenario';
    tone = 'neutral';
    title = 'Authored demo data, not extracted from a transcript.';
  }

  const palette = {
    good: {
      background: 'var(--band)',
      border: '1px solid var(--accent)',
      color: 'var(--accent)',
    },
    degraded: {
      background: 'var(--tl-status-degraded-bg)',
      border: '1px solid var(--tl-status-degraded-ring)',
      color: 'var(--tl-status-degraded-fg)',
    },
    neutral: {
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      color: 'var(--fg-muted)',
    },
  }[tone];

  return (
    <span
      title={title}
      className="inline-flex items-center text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded whitespace-nowrap"
      style={palette}
    >
      {label}
    </span>
  );
}
