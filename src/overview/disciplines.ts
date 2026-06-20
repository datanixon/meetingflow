import type { Participant, Discipline } from '../store/types';

export const DISCIPLINES: Discipline[] = ['product', 'engineering', 'design', 'leadership'];

const LABELS: Record<Discipline, string> = {
  product: 'Product',
  engineering: 'Engineering',
  design: 'Design',
  leadership: 'Leadership',
};
export const disciplineLabel = (d: Discipline): string => LABELS[d];

export interface DisciplineShare {
  discipline: Discipline | 'untagged';
  pct: number;
}

// Floor share aggregated by discipline, descending, omitting zero buckets.
// Untagged participants roll into an 'untagged' bucket. Share is id-keyed.
export function disciplineShares(
  participants: Participant[],
  totalShare: Record<string, number>,
): DisciplineShare[] {
  const buckets = new Map<Discipline | 'untagged', number>();
  for (const p of participants) {
    const key: Discipline | 'untagged' = p.discipline ?? 'untagged';
    buckets.set(key, (buckets.get(key) ?? 0) + (totalShare[p.id] ?? 0));
  }
  return [...buckets.entries()]
    .map(([discipline, share]) => ({ discipline, pct: Math.round(share * 100) }))
    .filter(d => d.pct > 0)
    .sort((a, b) => b.pct - a.pct);
}

// For a fractured concept: the diverging speakers grouped by discipline, in
// canonical discipline order then 'untagged'. A fragment matches a participant
// by id OR name (file mode: id===name; scenario fragments may be either).
export function conceptDisciplines(
  fragments: string[],
  participants: Participant[],
): { discipline: Discipline | 'untagged'; names: string[] }[] {
  const buckets = new Map<Discipline | 'untagged', string[]>();
  for (const frag of fragments) {
    const p = participants.find(pp => pp.id === frag || pp.name === frag);
    const key: Discipline | 'untagged' = p?.discipline ?? 'untagged';
    const arr = buckets.get(key) ?? [];
    arr.push(p?.name ?? frag);
    buckets.set(key, arr);
  }
  const order: (Discipline | 'untagged')[] = [...DISCIPLINES, 'untagged'];
  return order.filter(k => buckets.has(k)).map(discipline => ({ discipline, names: buckets.get(discipline)! }));
}
