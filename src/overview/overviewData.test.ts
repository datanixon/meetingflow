import { describe, it, expect } from 'vitest';
import {
  floorLeaderboard,
  imbalanceVerdict,
  topicAllocation,
  fixationVerdict,
  unresolvedFractures,
  alignmentVerdict,
  representativeToken,
  trustSummary,
} from './overviewData';
import type { Participant, Topic } from '../store/types';
import type {
  ParticipationState, TopicState, ConceptsState,
  RiverToken, PulseToken, FractureToken,
} from '../sources/types';

const participants: Participant[] = [
  { id: 'Alice', name: 'Alice', color: '#a' },
  { id: 'Bob', name: 'Bob', color: '#b' },
];
const participation: ParticipationState = {
  totalShare: { Alice: 0.75, Bob: 0.25 },
  windowShare: {},
  dominantSpeaker: 'Alice',
  imbalance: 0.75,
  relativeDominance: 0.5,
  imbalanceAboveThresholdSec: 40,
};

const topics: Topic[] = [
  { id: 'Roadmap', label: 'Roadmap', shortLabel: 'Roadmap', color: '#r' },
  { id: 'Hiring', label: 'Hiring', shortLabel: 'Hiring', color: '#h' },
];
const topicState: TopicState = {
  shares: { Roadmap: 0.8, Hiring: 0.2 },
  durations: { Roadmap: { firstSec: 0, lastSec: 200 }, Hiring: { firstSec: 50, lastSec: 60 } },
  topicEntropy: 0.72,
  topicDrift: 0.6,
  dominantTopic: 'Roadmap',
};

describe('floorLeaderboard', () => {
  it('sorts participants by total share, descending, with rounded percent', () => {
    expect(floorLeaderboard(participants, participation)).toEqual([
      { id: 'Alice', name: 'Alice', color: '#a', sharePct: 75 },
      { id: 'Bob', name: 'Bob', color: '#b', sharePct: 25 },
    ]);
  });
});

describe('imbalanceVerdict', () => {
  it('names the dominant speaker + their share when imbalance is high', () => {
    expect(imbalanceVerdict(participants, participation)).toMatch(/Alice/);
    expect(imbalanceVerdict(participants, participation)).toMatch(/75%/);
  });
  it('reports a balanced floor when dominance is low', () => {
    const balanced = { ...participation, relativeDominance: 0.0, dominantSpeaker: undefined };
    expect(imbalanceVerdict(participants, balanced)).toMatch(/balanced/i);
  });
  it('does not call a near-fair share "dominated" (n-independent bug fix)', () => {
    // 3-person meeting: top speaker at 34% is ~fair share (33%). The OLD logic
    // gated on `imbalance < 0.34`, so imbalance 0.34 wrongly read "dominated".
    // The new logic reads relativeDominance (n-independent) → must be balanced.
    const threePeople: Participant[] = [
      ...participants,
      { id: 'Carol', name: 'Carol', color: '#c' },
    ];
    const nearFair: ParticipationState = {
      totalShare: { Alice: 0.34, Bob: 0.33, Carol: 0.33 },
      windowShare: {},
      dominantSpeaker: 'Alice',
      imbalance: 0.34,
      relativeDominance: 0.01,
      imbalanceAboveThresholdSec: 0,
    };
    expect(imbalanceVerdict(threePeople, nearFair)).toMatch(/balanced/i);
  });
});

describe('topicAllocation', () => {
  it('sorts topics by share descending with percent + duration seconds', () => {
    expect(topicAllocation(topics, topicState)).toEqual([
      { label: 'Roadmap', color: '#r', sharePct: 80, durationSec: 200 },
      { label: 'Hiring', color: '#h', sharePct: 20, durationSec: 10 },
    ]);
  });
});

describe('fixationVerdict', () => {
  it('flags fixation on the dominant topic when drift is present', () => {
    expect(fixationVerdict(topics, topicState)).toMatch(/Roadmap/);
  });
  it('reports balanced attention when no dominant topic', () => {
    expect(fixationVerdict(topics, { ...topicState, dominantTopic: undefined })).toMatch(/balanced|stable/i);
  });
});

describe('unresolvedFractures', () => {
  it('returns only fractured-state snapshots', () => {
    const state: ConceptsState = {
      alignmentScore: 50,
      fracturedCount: 1,
      snapshots: [
        { id: 'velocity', label: 'velocity', x: 0, y: 0, state: 'fractured', fragments: ['Alice', 'Bob'], bridges: [], mentions: 3 },
        { id: 'scope', label: 'scope', x: 0, y: 0, state: 'unified', fragments: [], bridges: [], mentions: 1 },
      ],
    };
    expect(unresolvedFractures(state).map(s => s.id)).toEqual(['velocity']);
  });
});

describe('alignmentVerdict', () => {
  it('describes the alignment band', () => {
    expect(alignmentVerdict(90)).toMatch(/aligned|strong/i);
    expect(alignmentVerdict(50)).toMatch(/some|partial|diverg/i);
    expect(alignmentVerdict(20)).toMatch(/diverg|fractured/i);
  });
});

describe('representativeToken', () => {
  const river: RiverToken[] = [
    { kind: 'river', speaker: 'Alice', type: 'new', startSec: 0, endSec: 1, isFinal: true, evidence: { sourceIndices: [0], quote: 'a' } },
  ];
  const pulse: PulseToken[] = [
    { kind: 'pulse', topic: 'Roadmap', weight: 2, startSec: 0, evidence: { sourceIndices: [0], quote: 'r' } },
  ];
  const fracture: FractureToken[] = [
    { kind: 'fracture', concept: 'velocity', action: 'use', startSec: 0, evidence: { sourceIndices: [0], quote: 'v' } },
    { kind: 'fracture', concept: 'velocity', action: 'fracture', startSec: 1, evidence: { sourceIndices: [0, 1], quote: 'v2' } },
  ];
  const tokens = { river, pulse, fracture };

  it('finds a river token by speaker', () => {
    expect(representativeToken({ kind: 'river', speaker: 'Alice' }, tokens)).toBe(river[0]);
  });
  it('finds a pulse token by topic', () => {
    expect(representativeToken({ kind: 'pulse', topic: 'Roadmap' }, tokens)).toBe(pulse[0]);
  });
  it('prefers a fracture-action token over a use token for a concept', () => {
    expect(representativeToken({ kind: 'fracture', concept: 'velocity' }, tokens)).toBe(fracture[1]);
  });
  it('returns null when nothing matches', () => {
    expect(representativeToken({ kind: 'pulse', topic: 'Ghost' }, tokens)).toBeNull();
  });
});

describe('trustSummary', () => {
  const healthyConcepts: ConceptsState = {
    alignmentScore: 92, fracturedCount: 0,
    snapshots: [{ id: 'scope', label: 'scope', x: 0, y: 0, state: 'unified', fragments: [], bridges: [], mentions: 2 }],
  };
  const fracturedConcepts: ConceptsState = {
    alignmentScore: 30, fracturedCount: 2,
    snapshots: [
      { id: 'velocity', label: 'velocity', x: 0, y: 0, state: 'fractured', fragments: ['a', 'b'], bridges: [], mentions: 4 },
      { id: 'scope', label: 'scope', x: 0, y: 0, state: 'fractured', fragments: ['c'], bridges: [], mentions: 2 },
    ],
  };
  const river: RiverToken[] = [
    { kind: 'river', speaker: 'Alice', type: 'new', startSec: 0, endSec: 1, isFinal: true, evidence: { sourceIndices: [0], quote: 'a' } },
    { kind: 'river', speaker: 'Bob', type: 'new', startSec: 0, endSec: 1, isFinal: true, evidence: { sourceIndices: [1], quote: 'b' } },
  ];
  const pulse: PulseToken[] = [
    { kind: 'pulse', topic: 'Roadmap', weight: 2, startSec: 0, evidence: { sourceIndices: [0], quote: 'r' } },
    { kind: 'pulse', topic: 'Hiring', weight: 1, startSec: 0, evidence: { sourceIndices: [1], quote: 'h' } },
  ];

  it('grades a balanced, aligned meeting highly', () => {
    const balanced: ParticipationState = { totalShare: { Alice: 0.5, Bob: 0.5 }, windowShare: {}, imbalance: 0, relativeDominance: 0, imbalanceAboveThresholdSec: 0 };
    const stable: TopicState = { shares: { Roadmap: 0.5, Hiring: 0.5 }, durations: {}, topicEntropy: 1, topicDrift: 0 };
    const t = trustSummary(participants, balanced, topics, stable, healthyConcepts, { river, pulse, fracture: [] });
    expect(t.grade).toBe('A');
    expect(t.tone).toBe('healthy');
    expect(t.openFractures).toBe(0);
  });

  it('grades a lopsided, fixated, fractured meeting poorly', () => {
    const t = trustSummary(participants, participation, topics, topicState, fracturedConcepts, { river, pulse, fracture: [] });
    expect(t.grade).toBe('D');
    expect(t.tone).toBe('critical');
    expect(t.openFractures).toBe(2);
    expect(t.verdict).toMatch(/Alice/);
  });

  it('floor verdict stays balanced for a near-fair share even with a nominal dominant speaker', () => {
    const nearFair: ParticipationState = { totalShare: { Alice: 0.34, Bob: 0.33 }, windowShare: {}, dominantSpeaker: 'Alice', imbalance: 0.34, relativeDominance: 0.05, imbalanceAboveThresholdSec: 0 };
    const stable: TopicState = { shares: { Roadmap: 0.5, Hiring: 0.5 }, durations: {}, topicEntropy: 1, topicDrift: 0 };
    const t = trustSummary(participants, nearFair, topics, stable, healthyConcepts, { river, pulse, fracture: [] });
    expect(t.verdict).toMatch(/floor stayed balanced/i);
    expect(t.verdict).not.toMatch(/carried the floor/i);
  });

  it('counts every row as a flag and reports unlinked rows as dropped', () => {
    const balanced: ParticipationState = { totalShare: { Alice: 0.5, Bob: 0.5 }, windowShare: {}, imbalance: 0, relativeDominance: 0, imbalanceAboveThresholdSec: 0 };
    const stable: TopicState = { shares: { Roadmap: 0.5, Hiring: 0.5 }, durations: {}, topicEntropy: 1, topicDrift: 0 };
    // 2 speakers + 2 topics + 0 unresolved fractures, all evidence-linked.
    const linked = trustSummary(participants, balanced, topics, stable, healthyConcepts, { river, pulse, fracture: [] });
    expect(linked.flagCount).toBe(4);
    expect(linked.droppedCount).toBe(0);
    // Drop the pulse evidence: those two topic rows can no longer resolve to a token.
    const dropped = trustSummary(participants, balanced, topics, stable, healthyConcepts, { river, pulse: [], fracture: [] });
    expect(dropped.droppedCount).toBe(2);
  });
});
