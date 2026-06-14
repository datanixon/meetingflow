import type { Topic, Concept } from '../store/types';
import type { PulseToken, FractureToken } from '../sources/types';
import { pulsePalette } from '../viz/palettes';
import { shortLabel } from './tokenize';

const COLS = 3;

function distinctInOrder<T>(items: T[], keyFn: (t: T) => string): string[] {
  const out: string[] = [];
  for (const item of items) {
    const k = keyFn(item);
    if (!out.includes(k)) out.push(k);
  }
  return out;
}

// Builds the Topic[] the Pulse engine needs. Labels are taken verbatim from the
// tokens so every PulseToken.topic matches a Topic.label (engine key contract).
export function topicsFromTokens(pulse: PulseToken[]): Topic[] {
  const labels = distinctInOrder(pulse, t => t.topic);
  return labels.map((label, i) => ({
    id: label,
    label,
    shortLabel: shortLabel(label),
    color: pulsePalette.topics[i % pulsePalette.topics.length],
  }));
}

// Builds the Concept[] the Fracture engine needs (it no-ops on unregistered
// concepts). Labels verbatim so every FractureToken.concept matches a
// Concept.label; positions mirror the scenario 3-column 700x420 grid.
export function conceptsFromTokens(fracture: FractureToken[]): Concept[] {
  const labels = distinctInOrder(fracture, t => t.concept);
  return labels.map((label, i) => ({
    id: label,
    label,
    x: 150 + (i % COLS) * 200,
    y: 100 + Math.floor(i / COLS) * 150,
    state: 'unified',
    fragments: [],
    bridges: [],
    mentions: 0,
  }));
}
