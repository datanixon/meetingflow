import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMeetingStore } from '../../store/meetingStore';
import type { AlertFiring } from '../../engine/alerts';
import type { TabId } from '../../store/types';

const AUTO_DISMISS_MS = 8000;

const LENS_LABELS: Record<AlertFiring['lens'], string> = {
  river: 'River Delta',
  pulse: 'Pulse',
  fracture: 'Fracture Map',
};

// Each lens alert carries its own status tone for the left rule.
const LENS_RULE: Record<TabId, string> = {
  river: 'var(--tl-status-info-fg)',
  pulse: 'var(--tl-status-degraded-fg)',
  fracture: 'var(--tl-status-critical-fg)',
};

export function ToastStack() {
  const toasts = useMeetingStore(s => s.toasts);
  const dismiss = useMeetingStore(s => s.dismissToast);

  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-2 max-w-sm">
      <AnimatePresence>
        {toasts.map(t => (
          <Toast key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Toast({ toast, onDismiss }: { toast: AlertFiring; onDismiss: () => void }) {
  const setActiveTab = useMeetingStore(s => s.setActiveTab);
  const setViewMode = useMeetingStore(s => s.setViewMode);

  useEffect(() => {
    const id = setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(id);
  }, [onDismiss]);

  const viewInLens = () => {
    setViewMode('replay');
    setActiveTab(toast.lens);
    onDismiss();
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.2 }}
      className="rounded-md shadow-lg px-4 py-3"
      style={{
        background: 'var(--band)',
        color: 'var(--band-fg)',
        borderLeft: `3px solid ${LENS_RULE[toast.lens]}`,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div
            className="text-[10px] uppercase tracking-wider font-semibold mb-1"
            style={{ color: LENS_RULE[toast.lens] }}
          >
            {LENS_LABELS[toast.lens]} alert
          </div>
          <div className="text-sm" style={{ color: 'var(--band-fg)' }}>
            {toast.message}
          </div>
          <button
            onClick={viewInLens}
            className="text-xs font-medium mt-2"
            style={{ color: 'var(--accent)' }}
          >
            View in {LENS_LABELS[toast.lens]} →
          </button>
        </div>
        <button
          onClick={onDismiss}
          className="text-xs leading-none"
          style={{ color: 'var(--band-fg)', opacity: 0.6 }}
          title="Dismiss"
        >
          &times;
        </button>
      </div>
    </motion.div>
  );
}
