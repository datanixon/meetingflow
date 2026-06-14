import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMeetingStore } from '../../store/meetingStore';
import { citedLineRows } from '../../overview/evidence';

// First overlay in the app: a right-side transcript drawer that shows the source
// lines behind a flag, with the cited utterance(s) highlighted and scrolled into
// view. Driven by store.evidenceFor; closes on backdrop click or Esc.
export function EvidenceDrawer() {
  const evidenceFor = useMeetingStore(s => s.evidenceFor);
  const utterances = useMeetingStore(s => s.utterances);
  const hideEvidence = useMeetingStore(s => s.hideEvidence);
  const firstCitedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') hideEvidence(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hideEvidence]);

  useEffect(() => {
    if (evidenceFor) firstCitedRef.current?.scrollIntoView({ block: 'center' });
  }, [evidenceFor]);

  const sourceIndices = evidenceFor?.evidence?.sourceIndices ?? [];
  const rows = citedLineRows(utterances, sourceIndices);
  let firstCitedSeen = false;

  return (
    <AnimatePresence>
      {evidenceFor && (
        <>
          <motion.div
            className="fixed inset-0 z-40"
            style={{ background: 'rgba(20,16,8,0.35)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={hideEvidence}
          />
          <motion.aside
            className="fixed top-0 right-0 z-50 h-full w-[420px] max-w-[90vw] flex flex-col"
            style={{ background: 'var(--shell-bg)', borderLeft: '1px solid var(--shell-border)' }}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="px-5 py-4 flex items-start gap-3" style={{ borderBottom: '1px solid var(--shell-border)' }}>
              <div className="flex-1">
                <div className="text-[10px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--shell-muted)' }}>
                  Evidence · {evidenceFor.kind}
                </div>
                <div className="text-[13px] leading-snug" style={{ color: 'var(--shell-text)' }}>
                  “{evidenceFor.evidence?.quote ?? 'No quote recorded.'}”
                </div>
              </div>
              <button
                onClick={hideEvidence}
                className="text-lg leading-none px-1"
                style={{ color: 'var(--shell-muted)' }}
                aria-label="Close evidence"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {rows.length === 0 && (
                <p className="text-xs" style={{ color: 'var(--shell-muted)' }}>
                  No source transcript available for this flag.
                </p>
              )}
              {rows.map(({ utterance, cited }) => {
                const isFirstCited = cited && !firstCitedSeen;
                if (isFirstCited) firstCitedSeen = true;
                return (
                  <div
                    key={utterance.index}
                    ref={isFirstCited ? firstCitedRef : undefined}
                    className="py-1.5 px-2 rounded text-[12px] leading-relaxed"
                    style={{
                      background: cited ? 'var(--shell-surface)' : 'transparent',
                      borderLeft: cited ? '2px solid var(--shell-accent)' : '2px solid transparent',
                      color: cited ? 'var(--shell-text)' : 'var(--shell-muted)',
                    }}
                  >
                    <span className="font-semibold">{utterance.speaker}: </span>
                    {utterance.text}
                  </div>
                );
              })}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
