import type { LegendEntry } from './LegendKey';

// Glyphs are illustrative — drawn with theme tokens (--accent / --fg-muted), not
// per-speaker colors — so they teach shape/meaning, not a specific identity.
const A = 'var(--accent)';
const M = 'var(--fg-muted)';

export const riverLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="4" fill={A} /></svg>
    ),
    label: 'a contribution',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill="none" stroke={A} strokeOpacity="0.4" />
        <circle cx="9" cy="9" r="4" fill={A} />
      </svg>
    ),
    label: 'others built on it (bigger ring = more)',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="4" fill={M} fillOpacity="0.3" stroke={M} strokeWidth="1" />
      </svg>
    ),
    label: 'ignored — no one built on it',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M2 13 C 7 13, 7 5, 16 5" fill="none" stroke={A} strokeWidth="1.5" />
      </svg>
    ),
    label: 'builds on an earlier point',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M2 9 H 11" stroke={A} strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="11" y="13" fontSize="10" fill={A}>{'↻'}</text>
      </svg>
    ),
    label: 'redirect — changes direction',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="2" y="6" width="14" height="6" rx="2" fill={A} fillOpacity="0.18" />
      </svg>
    ),
    label: 'each row is one speaker',
  },
];

export const pulseLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="2" y="4" width="14" height="3" rx="1.5" fill={A} />
        <rect x="2" y="10" width="14" height="6" rx="2" fill={M} fillOpacity="0.5" />
      </svg>
    ),
    label: 'band thickness = share of attention, over time',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="3" y="3" width="5" height="5" rx="1" fill={A} />
        <rect x="10" y="3" width="5" height="5" rx="1" fill={M} fillOpacity="0.6" />
        <rect x="3" y="10" width="5" height="5" rx="1" fill={M} fillOpacity="0.4" />
      </svg>
    ),
    label: 'each colour is a topic (see Topics above)',
  },
];

export const fractureLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="6" cy="9" r="4" fill="none" stroke={A} strokeWidth="1.5" />
        <circle cx="12" cy="9" r="4" fill="none" stroke={A} strokeWidth="1.5" />
        <line x1="9" y1="4" x2="9" y2="14" stroke={A} strokeWidth="1" strokeDasharray="2 2" strokeOpacity="0.6" />
      </svg>
    ),
    label: 'one concept, divergent meanings',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="3" cy="13" r="2" fill={A} />
        <circle cx="15" cy="13" r="2" fill={A} />
        <path d="M3 13 Q 9 3, 15 13" fill="none" stroke={A} strokeWidth="1.2" strokeDasharray="3 2" />
      </svg>
    ),
    label: 'a bridge drawn between concepts',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill={A} fillOpacity="0.15" />
        <circle cx="9" cy="9" r="4.5" fill="none" stroke={A} strokeWidth="2" />
      </svg>
    ),
    label: 'concept resolved',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="4" cy="9" r="2.5" fill={A} />
        <circle cx="12" cy="9" r="5" fill={A} />
      </svg>
    ),
    label: 'bigger circle = more mentions',
  },
];

// Heuristic (file) mode: same glyphs as riverLegend, but "build" is turn-adjacency,
// so the wording is "replied after" rather than "builds on".
const riverHeuristicLabels = [
  'a contribution',
  'others replied after it (bigger ring = more)',
  'ignored — no one replied after',
  'replied after an earlier point',
  'redirect — changes direction',
  'each row is one speaker',
];

export const riverLegendHeuristic: LegendEntry[] = riverLegend.map((e, i) => ({
  glyph: e.glyph,
  label: riverHeuristicLabels[i],
}));
