import type { Participant, Topic, Concept, TabId, PulseWeight } from '../store/types';

// --- Tokens emitted on the three streams ---

export interface TokenEvidence {
  sourceIndices: number[];
  quote: string;
}

export interface RiverToken {
  kind: 'river';
  id?: string;
  speaker: string;
  type: 'new' | 'build' | 'redirect';
  target?: string;
  label?: string;
  startSec: number;
  endSec: number;
  isFinal: boolean;
  evidence?: TokenEvidence;
  degraded?: boolean;
}

export interface PulseToken {
  kind: 'pulse';
  topic: string;
  weight: PulseWeight;
  marker?: string;
  startSec: number;
  evidence?: TokenEvidence;
  degraded?: boolean;
}

export interface FractureToken {
  kind: 'fracture';
  concept: string;
  action: 'use' | 'fracture' | 'bridge' | 'merge' | 'resolve';
  meaning?: string;
  fragments?: string[];
  bridgeConcepts?: string[];
  mergeTarget?: string;
  speaker?: string;
  startSec: number;
  evidence?: TokenEvidence;
  degraded?: boolean;
}

export type StreamToken = RiverToken | PulseToken | FractureToken;
export type TokenKind = StreamToken['kind'];

// --- Source contract ---

export interface SourceContext {
  participants: Participant[];
  topics: Topic[];
  concepts: Concept[];
  scenarioTitle?: string;
  scenarioInsight?: string;
  scenarioMetaphor?: TabId | 'combined';
  // How Pulse/Fracture were produced, decided once at extraction time (not from
  // streamed tokens) so the UI can show a stable source badge before replay ends.
  // Only set for File mode; undefined for scenarios / live audio.
  extractionKind?: 'llm' | 'heuristic';
  sessionDurationSec: number;
}

export interface TokenSource {
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
  setSpeed(mult: number): void;
  onToken(cb: (t: StreamToken) => void): void;
  onContext(cb: (ctx: SourceContext) => void): void;
  onElapsed(cb: (sec: number) => void): void;
  onComplete(cb: () => void): void;
  supportedKinds(): TokenKind[];
}

// --- Calculator outputs (derived state the UI reads) ---

export interface ParticipationState {
  totalShare: Record<string, number>;
  windowShare: Record<string, number>;
  dominantSpeaker?: string;
  imbalance: number;
  relativeDominance: number;
  imbalanceAboveThresholdSec: number;
}

export interface TopicState {
  shares: Record<string, number>;
  durations: Record<string, { firstSec: number; lastSec: number }>;
  topicEntropy: number;
  topicDrift: number;
  dominantTopic?: string;
  dominantSinceSec?: number;
}

export interface ConceptSnapshot {
  id: string;
  label: string;
  x: number;
  y: number;
  state: Concept['state'];
  fragments: string[];
  bridges: string[];
  mentions: number;
  mergeLabel?: string;
}

export interface ConceptsState {
  snapshots: ConceptSnapshot[];
  alignmentScore: number;
  fracturedCount: number;
  unresolvedFracturedSinceSec?: number;
}
