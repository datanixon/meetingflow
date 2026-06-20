import { describe, it, expect } from 'vitest';
import { DISCIPLINES, disciplineLabel, disciplineShares, conceptDisciplines } from './disciplines';
import type { Participant, Discipline } from '../store/types';

const P = (id: string, name: string, discipline?: Discipline): Participant => ({ id, name, color: '#000', discipline });

describe('disciplineLabel', () => {
  it('capitalizes each discipline', () => {
    expect(DISCIPLINES.map(disciplineLabel)).toEqual(['Product', 'Engineering', 'Design', 'Leadership']);
  });
});

describe('disciplineShares', () => {
  it('aggregates same-discipline speakers, sorts desc, rounds percent', () => {
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'engineering'), P('c', 'Carol', 'product')];
    const share = { a: 0.3, b: 0.4, c: 0.3 };
    expect(disciplineShares(ps, share)).toEqual([
      { discipline: 'product', pct: 60 },
      { discipline: 'engineering', pct: 40 },
    ]);
  });
  it('routes untagged speakers into an untagged bucket', () => {
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob')];
    expect(disciplineShares(ps, { a: 0.4, b: 0.6 })).toEqual([
      { discipline: 'untagged', pct: 60 },
      { discipline: 'product', pct: 40 },
    ]);
  });
  it('omits zero buckets and handles empty', () => {
    expect(disciplineShares([], {})).toEqual([]);
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'design')];
    expect(disciplineShares(ps, { a: 1 })).toEqual([{ discipline: 'product', pct: 100 }]);
  });
});

describe('conceptDisciplines', () => {
  const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'engineering'), P('d', 'Dana', 'product')];
  it('groups fragment speakers by discipline in canonical order, preserving names', () => {
    expect(conceptDisciplines(['Alice', 'Bob', 'Dana'], ps)).toEqual([
      { discipline: 'product', names: ['Alice', 'Dana'] },
      { discipline: 'engineering', names: ['Bob'] },
    ]);
  });
  it('routes unknown speakers to untagged and handles empty', () => {
    expect(conceptDisciplines(['Ghost'], ps)).toEqual([{ discipline: 'untagged', names: ['Ghost'] }]);
    expect(conceptDisciplines([], ps)).toEqual([]);
  });
  it('matches a fragment by id or name', () => {
    expect(conceptDisciplines(['a'], ps)).toEqual([{ discipline: 'product', names: ['Alice'] }]);
  });
});
