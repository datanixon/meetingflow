import { describe, it, expect } from 'vitest';
import { contentWords, shortLabel } from './tokenize';

describe('contentWords', () => {
  it('lowercases and keeps words of length >= 4', () => {
    expect(contentWords('We should Ship the Feature')).toEqual(['should', 'ship', 'feature']);
  });

  it('drops stopwords even when long', () => {
    expect(contentWords('that should because their')).toEqual(['should']);
  });

  it('strips punctuation and digits', () => {
    expect(contentWords('roadmap, roadmap! 2026 plan-v2')).toEqual(['roadmap', 'roadmap', 'plan']);
  });

  it('returns empty array for empty input', () => {
    expect(contentWords('')).toEqual([]);
  });
});

describe('shortLabel', () => {
  it('returns the label unchanged when 12 chars or fewer', () => {
    expect(shortLabel('Roadmap')).toBe('Roadmap');
    expect(shortLabel('TwelveChars0')).toBe('TwelveChars0'); // exactly 12
  });

  it('truncates to 10 chars + ".." past 12 chars', () => {
    expect(shortLabel('Infrastructure')).toBe('Infrastruc..');
  });
});
