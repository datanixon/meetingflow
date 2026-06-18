import type { ReactNode } from 'react';

export interface LegendEntry {
  glyph: ReactNode;
  label: string;
}

// A persistent "how to read this" key for a lens. Styled like the existing
// sidebar sub-sections (top border + uppercase muted header); each row pairs a
// small glyph with a plain-language label. Presentational only.
export function LegendKey({ title = 'How to read this', entries, badge }: { title?: string; entries: LegendEntry[]; badge?: ReactNode }) {
  return (
    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--fg-muted)' }}>
          {title}
        </span>
        {badge}
      </div>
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
    </div>
  );
}
