// Theme-resolved palettes for the three D3 lenses.
//
// The render functions take a `palette` argument; the only thing that changes
// per theme is the values here. `getPalette()` reads the active `data-theme`
// off <html> and returns the matching palette (categorical series + status
// colors included). Static `riverPalette` / `pulsePalette` remain for
// build-time color assignment (scenarios + extraction) and non-DOM fallback.

export interface StateColor {
  fill: string;
  stroke: string;
  label: string;
}

export type ConceptStateKey =
  | 'unified' | 'fractured' | 'bridged' | 'merged' | 'resolved' | 'absorbed';

export type StateColorMap = Record<ConceptStateKey, StateColor>;

export interface LensPalette {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  highlight: string;
  grid: string;
  dark: boolean;
  /** categorical scale for speakers / topics — varies by light/dark only */
  series: string[];
  participants: string[];
  topics: string[];
  states: StateColorMap;
}

export type ThemeName = 'tl-light' | 'tl-dark' | 'neutral-light' | 'neutral-dark';

interface ThemeBase {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  highlight: string;
  grid: string;
  dark: boolean;
}

const THEMES: Record<ThemeName, ThemeBase> = {
  'tl-light':      { bg: '#EFE7D6', surface: '#F5EFE5', text: '#1B3A2F', muted: '#2D5040', accent: '#B8935A', highlight: '#8E4A33', grid: '#E0D6C0', dark: false },
  'tl-dark':       { bg: '#14231C', surface: '#1E3228', text: '#ECE6D9', muted: '#AEC3B2', accent: '#C9A877', highlight: '#E0A488', grid: '#334C3E', dark: true },
  'neutral-light': { bg: '#F5F5F3', surface: '#FFFFFF', text: '#1C1C1A', muted: '#57564F', accent: '#3F3F3A', highlight: '#A33B33', grid: '#E4E4E1', dark: false },
  'neutral-dark':  { bg: '#0F0F11', surface: '#1A1A1D', text: '#F4F4F2', muted: '#B8B8B2', accent: '#BFBFB8', highlight: '#E89088', grid: '#2E2E32', dark: true },
};

// Categorical speaker/topic series — varies by light/dark only, not brand.
const LIGHT_SERIES = ['#3F6E50', '#A07F4E', '#2C5775', '#6D8B79', '#8A5A1F', '#9C6B4A', '#5A7A3E', '#46627B'];
const DARK_SERIES  = ['#8FAE97', '#C9A877', '#9DC0D8', '#A9C3B0', '#E0B877', '#D8A488', '#B6C98A', '#92AEC8'];

// Fracture concept-state colors. fractured → critical, bridged/resolved → gold,
// unified → forest/sage, absorbed → muted.
const STATE_LIGHT: StateColorMap = {
  unified:   { fill: '#3F6E5022', stroke: '#3F6E50', label: 'Unified' },
  fractured: { fill: '#8C2E2A22', stroke: '#8C2E2A', label: 'Fractured' },
  bridged:   { fill: '#B8935A33', stroke: '#A07F4E', label: 'Bridged' },
  merged:    { fill: '#2D504033', stroke: '#2D5040', label: 'Merged' },
  resolved:  { fill: '#B8935A44', stroke: '#A07F4E', label: 'Resolved' },
  absorbed:  { fill: '#8A796833', stroke: '#8A7968', label: 'Absorbed' },
};
const STATE_DARK: StateColorMap = {
  unified:   { fill: '#8FAE9733', stroke: '#8FAE97', label: 'Unified' },
  fractured: { fill: '#E89D9833', stroke: '#E89D98', label: 'Fractured' },
  bridged:   { fill: '#C9A87744', stroke: '#C9A877', label: 'Bridged' },
  merged:    { fill: '#AEC3B233', stroke: '#AEC3B2', label: 'Merged' },
  resolved:  { fill: '#C9A87755', stroke: '#C9A877', label: 'Resolved' },
  absorbed:  { fill: '#9A9A9433', stroke: '#9A9A94', label: 'Absorbed' },
};

const DEFAULT_THEME: ThemeName = 'tl-light';

function resolveThemeName(theme?: string): ThemeName {
  if (theme && theme in THEMES) return theme as ThemeName;
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr && attr in THEMES) return attr as ThemeName;
  }
  return DEFAULT_THEME;
}

/** Resolve the lens palette for a theme key (or the active `data-theme`). */
export function getPalette(theme?: string): LensPalette {
  const base = THEMES[resolveThemeName(theme)];
  const series = base.dark ? DARK_SERIES : LIGHT_SERIES;
  const states = base.dark ? STATE_DARK : STATE_LIGHT;
  return { ...base, series, participants: series, topics: series, states };
}

// ── Static exports — build-time color assignment + non-DOM fallback ──
// Categorical colors here use the light series; the renderers re-resolve by
// index against the active theme at paint time.
export const riverPalette = { ...THEMES[DEFAULT_THEME], participants: LIGHT_SERIES };
export const pulsePalette = { ...THEMES[DEFAULT_THEME], topics: LIGHT_SERIES };
