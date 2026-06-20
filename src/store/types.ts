export type Discipline = 'product' | 'engineering' | 'design' | 'leadership';

export interface Participant {
  id: string;
  name: string;
  color: string;
  role?: string;
  discipline?: Discipline;
}

export interface BaseEvent {
  id: string;
  t: number;
  speaker: string;
  timestamp: number;
}

// --- River Delta Events ---
export type RiverEventType = 'new' | 'build' | 'redirect';

export interface RiverEvent extends BaseEvent {
  kind: 'river';
  type: RiverEventType;
  label: string;
  transcript?: string;
  target?: string;
}

// --- Pulse Events ---
export type PulseWeight = 1 | 2 | 3;

export interface PulseEvent extends BaseEvent {
  kind: 'pulse';
  topic: string;
  weight: PulseWeight;
  label: string;
  transcript?: string;
  marker?: string;
}

// --- Fracture Map Events ---
export type FractureEventType = 'use' | 'fracture' | 'bridge' | 'merge' | 'resolve';

export interface FractureEvent extends BaseEvent {
  kind: 'fracture';
  type: FractureEventType;
  concept: string;
  label: string;
  transcript?: string;
  meaning?: string;
  fragments?: string[];
  bridgeConcepts?: string[];
  mergeTarget?: string;
  mergeSources?: string[];
}

export type MeetingEvent = RiverEvent | PulseEvent | FractureEvent;

// --- Concept (Fracture Map) ---
export type ConceptState = 'unified' | 'fractured' | 'bridged' | 'merged' | 'absorbed' | 'resolved';

export interface Concept {
  id: string;
  label: string;
  x: number;
  y: number;
  state: ConceptState;
  fragments: string[];
  bridges: string[][];
  mentions: number;
}

// --- Topic (Pulse) ---
export interface Topic {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
}

// --- Mode ---
export type SourceMode = 'scenarios' | 'live' | 'file';

export type TabId = 'river' | 'pulse' | 'fracture';

// --- Scenario ---
export interface Scenario {
  id: string;
  title: string;
  description: string;
  insight: string;
  metaphor: TabId | 'combined';
  participants: Participant[];
  events: MeetingEvent[];
  topics?: Topic[];
  concepts?: Concept[];
}
