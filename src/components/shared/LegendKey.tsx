import { useState, type ReactNode } from 'react';

export interface LegendEntry {
  glyph: ReactNode;
  label: string;
}

// A collapsible "how to read this" key for a lens. Collapsed by default so the
// lens-detail card stays short (the viz keeps its height on laptop screens);
// click the header to reveal the glyph legend. Styled like the existing sidebar
// sub-sections (top border + uppercase muted header). Presentational only.
export function LegendKey({ title = 'How to read this', entries, badge }: { title?: string; entries: LegendEntry[]; badge?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-2 mb-2">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold"
          style={{ color: 'var(--fg-muted)' }}
          aria-expanded={open}
        >
          <span
            className="inline-block transition-transform"
            style={{ transform: open ? 'rotate(90deg)' : 'none', fontSize: 9 }}
          >
            ▸
          </span>
          {title}
        </button>
        {badge}
      </div>
      {open && (
        <div className="flex flex-col gap-2">
          {entries.map((e, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="flex-shrink-0 flex items-center justify-center" style={{ width: 18, height: 18 }}>
                {e.glyph}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--fg-muted)' }}>
                {e.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
