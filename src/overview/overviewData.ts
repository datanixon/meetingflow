import type { Participant, Topic } from '../store/types';
import type {
  ParticipationState, TopicState, ConceptsState, ConceptSnapshot,
  StreamToken, RiverToken, PulseToken, FractureToken,
} from '../sources/types';
import {
  DOMINANCE_FLOOR_VERDICT, DOMINANCE_FLOOR_HEAVY,
  FLOOR_PENALTY_HEAVY, FLOOR_PENALTY_SOME, DRIFT_PENALTY, DRIFT_PENALTY_THRESHOLD,
  GRADE_A, GRADE_B, GRADE_C,
} from '../engine/thresholds';

const pct = (share: number) => Math.round(share * 100);

export interface FloorRow {
  id: string;
  name: string;
  color: string;
  sharePct: number;
}

// Speakers ranked by total floor share (descending).
export function floorLeaderboard(participants: Participant[], participation: ParticipationState): FloorRow[] {
  return participants
    .map(p => ({ id: p.id, name: p.name, color: p.color, sharePct: pct(participation.totalShare[p.id] ?? 0) }))
    .sort((a, b) => b.sharePct - a.sharePct);
}

// One-line floor verdict: names the dominant speaker when one speaker holds
// meaningfully more than their fair share (relativeDominance, n-independent).
export function imbalanceVerdict(participants: Participant[], participation: ParticipationState): string {
  if (participation.relativeDominance < DOMINANCE_FLOOR_VERDICT || !participation.dominantSpeaker) {
    return 'Floor was fairly balanced.';
  }
  const dom = participants.find(p => p.id === participation.dominantSpeaker);
  const name = dom?.name ?? participation.dominantSpeaker;
  return `${name} dominated the floor (${pct(participation.totalShare[participation.dominantSpeaker] ?? 0)}%).`;
}

export interface TopicRow {
  label: string;
  color: string;
  sharePct: number;
  durationSec: number;
}

// Topics ranked by attention share (descending), with span duration in seconds.
export function topicAllocation(topics: Topic[], topicState: TopicState): TopicRow[] {
  return topics
    .map(t => {
      const dur = topicState.durations[t.label];
      const durationSec = dur ? Math.round(dur.lastSec - dur.firstSec) : 0;
      return { label: t.label, color: t.color, sharePct: pct(topicState.shares[t.label] ?? 0), durationSec };
    })
    .sort((a, b) => b.sharePct - a.sharePct);
}

// One-line topic verdict: flags fixation when one topic held dominant share.
export function fixationVerdict(_topics: Topic[], topicState: TopicState): string {
  if (!topicState.dominantTopic) {
    return 'Attention stayed balanced across topics.';
  }
  return `Attention fixated on ${topicState.dominantTopic}.`;
}

// Concepts still in a fractured state at the end of the run.
export function unresolvedFractures(conceptsState: ConceptsState): ConceptSnapshot[] {
  return conceptsState.snapshots.filter(s => s.state === 'fractured');
}

// One-line alignment verdict for the shared-understanding score (0-100).
export function alignmentVerdict(score: number): string {
  if (score >= 70) return 'The team stayed strongly aligned.';
  if (score >= 40) return 'Some concepts diverged — partial alignment.';
  return 'Significant divergence — concepts fractured.';
}

export type TrustGrade = 'A' | 'B' | 'C' | 'D';
export type TrustTone = 'healthy' | 'degraded' | 'critical';

export interface TrustSummary {
  grade: TrustGrade;
  tone: TrustTone;
  verdict: string;
  topSharePct: number;
  alignment: number;
  openFractures: number;
  flagCount: number;
  droppedCount: number;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Post-run trust verdict: a composite grade over floor balance, topic drift and
// concept alignment, plus the evidence-linking audit ("N flags, 0 dropped").
export function trustSummary(
  participants: Participant[],
  participation: ParticipationState,
  topics: Topic[],
  topicState: TopicState,
  conceptsState: ConceptsState,
  tokens: { river: RiverToken[]; pulse: PulseToken[]; fracture: FractureToken[] },
): TrustSummary {
  const leaderboard = floorLeaderboard(participants, participation);
  const allocation = topicAllocation(topics, topicState);
  const fractures = unresolvedFractures(conceptsState);

  const topSharePct = leaderboard[0]?.sharePct ?? 0;
  const alignment = conceptsState.alignmentScore;
  const openFractures = fractures.length;

  const relDom = participation.relativeDominance;
  const floorPenalty = relDom > DOMINANCE_FLOOR_HEAVY ? FLOOR_PENALTY_HEAVY
    : relDom > DOMINANCE_FLOOR_VERDICT ? FLOOR_PENALTY_SOME : 0;
  const driftPenalty = topicState.topicDrift > DRIFT_PENALTY_THRESHOLD ? DRIFT_PENALTY : 0;
  const composite = Math.max(0, Math.min(100, alignment - floorPenalty - driftPenalty));

  const { grade, tone }: { grade: TrustGrade; tone: TrustTone } =
    composite >= GRADE_A ? { grade: 'A', tone: 'healthy' }
    : composite >= GRADE_B ? { grade: 'B', tone: 'healthy' }
    : composite >= GRADE_C ? { grade: 'C', tone: 'degraded' }
    : { grade: 'D', tone: 'critical' };

  const dom = participants.find(p => p.id === participation.dominantSpeaker);
  const floorPart = relDom > DOMINANCE_FLOOR_VERDICT && dom
    ? `${dom.name} carried the floor`
    : 'the floor stayed balanced';
  const topicPart = topicState.dominantTopic
    ? `attention fixated on ${topicState.dominantTopic}`
    : 'attention stayed spread';
  const alignPart = alignment >= 70
    ? 'the room kept shared definitions'
    : alignment >= 40
      ? 'some concepts diverged'
      : 'core concepts fractured';
  const verdict = `${cap(floorPart)}, ${topicPart}, and ${alignPart}.`;

  // Every overview row should resolve to a cited token. Anything that can't is "dropped".
  const rows: Row[] = [
    ...leaderboard.map(r => ({ kind: 'river', speaker: r.id }) as Row),
    ...allocation.map(r => ({ kind: 'pulse', topic: r.label }) as Row),
    ...fractures.map(c => ({ kind: 'fracture', concept: c.label }) as Row),
  ];
  const flagCount = rows.length;
  const droppedCount = rows.filter(r => representativeToken(r, tokens) === null).length;

  return { grade, tone, verdict, topSharePct, alignment, openFractures, flagCount, droppedCount };
}

type Row =
  | { kind: 'river'; speaker: string }
  | { kind: 'pulse'; topic: string }
  | { kind: 'fracture'; concept: string };

// Resolves an overview row back to a representative token so the evidence drawer
// has source lines to show. For a concept, prefers a 'fracture'-action token
// (the divergence) over a plain 'use'. Returns null when no token matches.
export function representativeToken(
  row: Row,
  tokens: { river: RiverToken[]; pulse: PulseToken[]; fracture: FractureToken[] },
): StreamToken | null {
  if (row.kind === 'river') {
    return tokens.river.find(t => t.speaker === row.speaker) ?? null;
  }
  if (row.kind === 'pulse') {
    return tokens.pulse.find(t => t.topic === row.topic) ?? null;
  }
  const forConcept = tokens.fracture.filter(t => t.concept === row.concept);
  return forConcept.find(t => t.action === 'fracture') ?? forConcept[0] ?? null;
}
