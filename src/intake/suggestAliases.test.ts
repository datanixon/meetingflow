import { describe, it, expect } from 'vitest';
import { suggestAliases } from './suggestAliases';

describe('suggestAliases', () => {
  it('merges a word-boundary prefix into one group with the longest canonical', () => {
    expect(suggestAliases(['John Smith', 'John'])).toEqual([
      { canonical: 'John Smith', members: ['John Smith', 'John'] },
    ]);
  });

  it('is case-insensitive and keeps the longest label as canonical', () => {
    expect(suggestAliases(['ALICE', 'alice smith'])).toEqual([
      { canonical: 'alice smith', members: ['ALICE', 'alice smith'] },
    ]);
  });

  it('does not merge distinct people who only share a first name', () => {
    expect(suggestAliases(['Bob Lee', 'Bob Chen'])).toEqual([
      { canonical: 'Bob Lee', members: ['Bob Lee'] },
      { canonical: 'Bob Chen', members: ['Bob Chen'] },
    ]);
  });

  it('does not merge on a partial-word prefix (Jo vs John)', () => {
    expect(suggestAliases(['Jo', 'John'])).toEqual([
      { canonical: 'Jo', members: ['Jo'] },
      { canonical: 'John', members: ['John'] },
    ]);
  });

  it('returns singleton groups, in input order, when nothing matches', () => {
    expect(suggestAliases(['Alice', 'Bob', 'Carol'])).toEqual([
      { canonical: 'Alice', members: ['Alice'] },
      { canonical: 'Bob', members: ['Bob'] },
      { canonical: 'Carol', members: ['Carol'] },
    ]);
  });
});
