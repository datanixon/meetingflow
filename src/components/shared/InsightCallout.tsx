import { motion } from 'framer-motion';

interface InsightCalloutProps {
  insight: string;
  accentColor?: string;
}

export function InsightCallout({ insight, accentColor = 'var(--shell-accent)' }: InsightCalloutProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', damping: 20, stiffness: 300 }}
      className="rounded-r-md py-2.5 px-3.5 mt-2.5"
      style={{
        background: `${accentColor}0F`,
        borderLeft: `3px solid ${accentColor}`,
      }}
    >
      <p className="text-xs leading-relaxed" style={{ color: 'var(--shell-text)' }}>
        <strong style={{ color: accentColor }}>Insight: </strong>
        {insight}
      </p>
    </motion.div>
  );
}
