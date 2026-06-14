import type { Participant, Topic } from '../store/types';
import type {
  ParticipationState, TopicState, ConceptsState, ConceptSnapshot,
  StreamToken, RiverToken, PulseToken, FractureToken,
} from '../sources/types';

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

// One-line floor verdict: names the dominant speaker when the floor is lopsided.
export function imbalanceVerdict(participants: Participant[], participation: ParticipationState): string {
  if (participation.imbalance < 0.34 || !participation.dominantSpeaker) {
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

// One-line topic verdict: flags fixation on the dominant topic when drift fired.
export function fixationVerdict(_topics: Topic[], topicState: TopicState): string {
  if (topicState.driftScore === 0 || !topicState.dominantTopic) {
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
