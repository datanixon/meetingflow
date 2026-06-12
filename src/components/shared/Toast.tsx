import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMeetingStore } from '../../store/meetingStore';
import type { AlertFiring } from '../../engine/alerts';

const AUTO_DISMISS_MS = 8000;

const LENS_LABELS: Record<AlertFiring['lens'], string> = {
  river: 'River Delta',
  pulse: 'Pulse',
  fracture: 'Fracture Map',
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
  useEffect(() => {
    const id = setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(id);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.2 }}
      className="rounded-md shadow-lg px-4 py-3 border"
      style={{
        background: 'var(--shell-surface)',
        borderColor: 'var(--shell-accent)',
        borderLeftWidth: 4,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div
            className="text-[10px] uppercase tracking-wider font-semibold mb-1"
            style={{ color: 'var(--shell-accent)' }}
          >
            {LENS_LABELS[toast.lens]} alert
          </div>
          <div className="text-sm" style={{ color: 'var(--shell-text)' }}>
            {toast.message}
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="text-xs leading-none"
          style={{ color: 'var(--shell-muted)' }}
          title="Dismiss"
        >
          &times;
        </button>
      </div>
    </motion.div>
  );
}
