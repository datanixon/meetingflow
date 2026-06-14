import { describe, it, expect } from 'vitest';
import { extractTopics } from './extractTopics';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'A', text: 'roadmap roadmap planning', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'B', text: 'budget budget concerns', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'A', text: 'roadmap timeline', startSec: 4, endSec: 6 },
];

describe('extractTopics', () => {
  it('derives topics from repeated content words, label-cased', () => {
    const { topics } = extractTopics(U);
    const labels = topics.map(t => t.label);
    expect(labels).toContain('Roadmap');
    expect(labels).toContain('Budget');
  });

  it('emits a pulse token per utterance that mentions a topic, topic = a Topic.label', () => {
    const { topics, tokens } = extractTopics(U);
    const labels = new Set(topics.map(t => t.label));
    expect(tokens.length).toBeGreaterThan(0);
    tokens.forEach(t => expect(labels.has(t.topic)).toBe(true));
  });

  it('weights by in-utterance mention count, clamped to 1..3', () => {
    const { tokens } = extractTopics(U);
    const first = tokens.find(t => t.topic === 'Roadmap' && t.startSec === 0);
    expect(first?.weight).toBe(2); // 'roadmap' appears twice in utterance 0
  });

  it('flags every token as degraded and attaches evidence', () => {
    const { tokens } = extractTopics(U);
    tokens.forEach(t => {
      expect(t.degraded).toBe(true);
      expect(t.evidence?.sourceIndices.length).toBeGreaterThan(0);
      expect(typeof t.evidence?.quote).toBe('string');
    });
  });

  it('builds shortLabel truncated past 12 chars', () => {
    const long: Utterance[] = [
      { index: 0, speaker: 'A', text: 'infrastructure infrastructure', startSec: 0, endSec: 2 },
      { index: 1, speaker: 'B', text: 'infrastructure migration', startSec: 2, endSec: 4 },
    ];
    const { topics } = extractTopics(long);
    const infra = topics.find(t => t.label === 'Infrastructure');
    expect(infra?.shortLabel).toBe('Infrastruc..');
  });
});
