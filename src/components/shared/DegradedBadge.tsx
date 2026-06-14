// A small "heuristic — no LLM" marker shown on Pulse/Fracture surfaces when the
// flags came from the offline heuristic provider rather than the LLM.
export function DegradedBadge() {
  return (
    <span
      title="These flags came from the offline heuristic (no LLM). Set VITE_EXTRACT_URL to upgrade."
      className="inline-flex items-center text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded"
      style={{
        background: 'var(--shell-surface)',
        border: '1px solid var(--shell-border)',
        color: 'var(--shell-muted)',
      }}
    >
      heuristic — no LLM
    </span>
  );
}
