import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarProps {
  children: React.ReactNode;
}

export function Sidebar({ children }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -left-3 top-3 z-10 w-6 h-6 rounded-full flex items-center justify-center text-xs border"
        style={{
          background: 'var(--shell-surface)',
          borderColor: 'var(--shell-border)',
          color: 'var(--shell-muted)',
        }}
      >
        {collapsed ? '<' : '>'}
      </button>
      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="w-[260px] pl-5 py-3 h-full overflow-y-auto">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
