import { create } from 'zustand';
import type {
  Participant,
  SourceMode,
  TabId,
  Scenario,
  Topic,
  Concept,
} from './types';
import type {
  TokenSource,
  StreamToken,
  RiverToken,
  PulseToken,
  FractureToken,
  ParticipationState,
  TopicState,
  ConceptsState,
  SourceContext,
} from '../sources/types';
import type { Utterance, SpeakerGroup, NormalizationPlan } from '../intake/types';
import { parseTranscript, suggestAliases } from '../intake';
import { StreamingInfluence } from '../engine/streamingInfluence';
import { StreamingTopics } from '../engine/streamingTopics';
import { StreamingConcepts } from '../engine/streamingConcepts';
import { AlertEngine, type AlertFiring } from '../engine/alerts';
import { ScenarioSource } from '../sources/ScenarioSource';
import { FileSource } from '../sources/FileSource';
import { buildFileResult } from '../sources/buildFileResult';

const influence = new StreamingInfluence();
const topicsEngine = new StreamingTopics();
const conceptsEngine = new StreamingConcepts();
const alertEngine = new AlertEngine();

interface MeetingStore {
  // Mode + source
  mode: SourceMode;
  source: TokenSource | null;

  // Setup / context
  participants: Participant[];
  topics: Topic[];
  concepts: Concept[];
  scenarios: Scenario[];
  activeScenario: string | null;
  scenarioTitle: string | null;
  scenarioDescription: string | null;
  scenarioInsight: string | null;
  extractionKind: 'llm' | 'heuristic' | null;
  sessionDurationSec: number;

  // Playback
  playing: boolean;
  playSpeed: number;
  elapsedSec: number;
  activeTab: TabId;
  completed: boolean;

  // Trust UI
  utterances: Utterance[];
  viewMode: 'replay' | 'overview';
  aboutOpen: boolean;
  evidenceFor: StreamToken | null;

  // Speaker review
  reviewing: boolean;
  pendingFilename: string | null;
  pendingContent: string | null;
  speakerGroups: SpeakerGroup[];
  loadedFilename: string | null;

  // Raw token buffers (for renderers that need history)
  riverTokens: RiverToken[];
  pulseTokens: PulseToken[];
  fractureTokens: FractureToken[];

  // Derived state (updated incrementally)
  participation: ParticipationState;
  topicState: TopicState;
  conceptsState: ConceptsState;

  // Toasts
  toasts: AlertFiring[];

  // Actions
  setMode: (mode: SourceMode) => void;
  setActiveTab: (tab: TabId) => void;
  setViewMode: (mode: 'replay' | 'overview') => void;
  setAboutOpen: (open: boolean) => void;
  showEvidence: (token: StreamToken) => void;
  hideEvidence: () => void;
  setScenarios: (scenarios: Scenario[]) => void;
  loadScenario: (id: string) => void;
  parseFile: (filename: string, content: string) => Promise<void>;
  confirmExtraction: (plan?: NormalizationPlan) => Promise<void>;
  cancelReview: () => void;
  attachSource: (source: TokenSource) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  setSpeed: (speed: number) => void;
  dismissToast: (id: string) => void;
}

const emptyParticipation: ParticipationState = {
  totalShare: {},
  windowShare: {},
  imbalance: 0,
  relativeDominance: 0,
  imbalanceAboveThresholdSec: 0,
};

const emptyTopicState: TopicState = {
  shares: {},
  durations: {},
  topicEntropy: 0,
  topicDrift: 0,
};

const emptyConceptsState: ConceptsState = {
  snapshots: [],
  alignmentScore: 100,
  fracturedCount: 0,
};

export const useMeetingStore = create<MeetingStore>((set, get) => ({
  mode: 'scenarios',
  source: null,

  participants: [],
  topics: [],
  concepts: [],
  scenarios: [],
  activeScenario: null,
  scenarioTitle: null,
  scenarioDescription: null,
  scenarioInsight: null,
  extractionKind: null,
  sessionDurationSec: 0,

  playing: false,
  playSpeed: 1,
  elapsedSec: 0,
  activeTab: 'river',
  completed: false,

  utterances: [],
  viewMode: 'replay',
  aboutOpen: false,
  evidenceFor: null,

  reviewing: false,
  pendingFilename: null,
  pendingContent: null,
  speakerGroups: [],
  loadedFilename: null,

  riverTokens: [],
  pulseTokens: [],
  fractureTokens: [],

  participation: emptyParticipation,
  topicState: emptyTopicState,
  conceptsState: emptyConceptsState,

  toasts: [],

  setMode: (mode) => {
    const cur = get();
    cur.source?.stop();
    influence.reset();
    topicsEngine.reset();
    conceptsEngine.reset();
    alertEngine.reset();
    set({
      mode,
      source: null,
      playing: false,
      elapsedSec: 0,
      completed: false,
      riverTokens: [],
      pulseTokens: [],
      fractureTokens: [],
      participation: emptyParticipation,
      topicState: emptyTopicState,
      conceptsState: emptyConceptsState,
      toasts: [],
      activeScenario: null,
      scenarioTitle: null,
      scenarioDescription: null,
      scenarioInsight: null,
      extractionKind: null,
      utterances: [],
      viewMode: 'replay',
      evidenceFor: null,
      reviewing: false,
      pendingFilename: null,
      pendingContent: null,
      speakerGroups: [],
      loadedFilename: null,
    });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  setViewMode: (mode) => set({ viewMode: mode }),

  setAboutOpen: (open) => set({ aboutOpen: open }),

  showEvidence: (token) => set({ evidenceFor: token }),

  hideEvidence: () => set({ evidenceFor: null }),

  setScenarios: (scenarios) => set({ scenarios }),

  loadScenario: (id) => {
    const scenario = get().scenarios.find(s => s.id === id);
    if (!scenario) return;

    const src = new ScenarioSource(scenario);
    get().attachSource(src);
    set({
      activeScenario: id,
      scenarioDescription: scenario.description,
      utterances: [],
      viewMode: 'replay',
      evidenceFor: null,
    });
  },

  parseFile: async (filename, content) => {
    if (!content?.trim()) {
      throw new Error('No transcript content found — the file may be empty or contain no recognisable speaker lines.');
    }
    const parsed = parseTranscript(filename, content);
    if (parsed.utterances.length === 0) {
      throw new Error('No transcript content found — the file may be empty or contain no recognisable speaker lines.');
    }
    set({ pendingFilename: filename, pendingContent: content });

    if (parsed.speakers.length < 2) {
      // nothing to review — extract straight away; clear pending if it fails
      try {
        await get().confirmExtraction();
      } catch (err) {
        set({ pendingFilename: null, pendingContent: null });
        throw err;
      }
      return;
    }
    set({ reviewing: true, speakerGroups: suggestAliases(parsed.speakers) });
  },

  confirmExtraction: async (plan) => {
    const { pendingFilename, pendingContent } = get();
    if (pendingFilename === null || pendingContent === null) return;

    const result = await buildFileResult(pendingFilename, pendingContent, plan); // throws on failure; caller handles
    const src = new FileSource(result);
    get().attachSource(src); // resets engines + buffers, registers callbacks

    // Post-hoc tool: show the answer first. Apply the context and run every token
    // through the engines up front so File mode lands on a populated Overview
    // without a replay. (attachSource only registers onContext; it fires on
    // start(), which we skip here.) Pressing Play resets — play() -> stop() when
    // completed — and re-runs the replay from zero.
    const ctx = result.context;
    if (plan?.disciplines) {
      ctx.participants = ctx.participants.map(p => ({ ...p, discipline: plan.disciplines![p.name] }));
    }
    influence.setParticipants(ctx.participants);
    topicsEngine.setTopics(ctx.topics);
    conceptsEngine.setConcepts(ctx.concepts);

    const ordered = [...result.tokens].sort((a, b) => a.startSec - b.startSec);
    const river: RiverToken[] = [];
    const pulse: PulseToken[] = [];
    const fracture: FractureToken[] = [];
    ordered.forEach(t => {
      if (t.kind === 'river') { influence.ingest(t); river.push(t); }
      else if (t.kind === 'pulse') { topicsEngine.ingest(t); pulse.push(t); }
      else { conceptsEngine.ingest(t); fracture.push(t); }
    });

    set({
      activeScenario: null,
      scenarioDescription: null,
      participants: ctx.participants,
      topics: ctx.topics,
      concepts: ctx.concepts,
      sessionDurationSec: ctx.sessionDurationSec,
      utterances: result.utterances,
      riverTokens: river,
      pulseTokens: pulse,
      fractureTokens: fracture,
      participation: influence.snapshot(),
      topicState: topicsEngine.snapshot(),
      conceptsState: conceptsEngine.snapshot(),
      completed: true,
      elapsedSec: ctx.sessionDurationSec,
      viewMode: 'overview',
      evidenceFor: null,
      reviewing: false,
      pendingFilename: null,
      pendingContent: null,
      speakerGroups: [],
      loadedFilename: pendingFilename,
    });
  },

  cancelReview: () => set({
    reviewing: false,
    pendingFilename: null,
    pendingContent: null,
    speakerGroups: [],
  }),

  attachSource: (source) => {
    const cur = get();
    cur.source?.stop();
    influence.reset();
    topicsEngine.reset();
    conceptsEngine.reset();
    alertEngine.reset();

    source.onContext((ctx: SourceContext) => {
      influence.setParticipants(ctx.participants);
      topicsEngine.setTopics(ctx.topics);
      conceptsEngine.setConcepts(ctx.concepts);
      set({
        participants: ctx.participants,
        topics: ctx.topics,
        concepts: ctx.concepts,
        scenarioTitle: ctx.scenarioTitle ?? null,
        scenarioInsight: ctx.scenarioInsight ?? null,
        extractionKind: ctx.extractionKind ?? null,
        sessionDurationSec: ctx.sessionDurationSec,
        riverTokens: [],
        pulseTokens: [],
        fractureTokens: [],
        participation: influence.snapshot(),
        topicState: topicsEngine.snapshot(),
        conceptsState: conceptsEngine.snapshot(),
        toasts: [],
        completed: false,
      });
    });

    source.onToken((token: StreamToken) => handleToken(token, set, get));

    source.onElapsed((sec: number) => set({ elapsedSec: sec }));

    source.onComplete(() => set({ playing: false, completed: true }));

    set({ source, playing: false, elapsedSec: 0, completed: false });
  },

  play: () => {
    const { source, playing, completed } = get();
    if (!source) return;
    if (playing) return;
    if (completed) get().stop(); // replay from the start after a finished run
    const isFresh = get().elapsedSec === 0;
    if (isFresh) source.start();
    else source.resume();
    set({ playing: true });
  },

  pause: () => {
    get().source?.pause();
    set({ playing: false });
  },

  stop: () => {
    get().source?.stop();
    influence.reset();
    topicsEngine.reset();
    conceptsEngine.reset();
    alertEngine.reset();
    set({
      playing: false,
      elapsedSec: 0,
      completed: false,
      riverTokens: [],
      pulseTokens: [],
      fractureTokens: [],
      participation: influence.snapshot(),
      topicState: topicsEngine.snapshot(),
      conceptsState: conceptsEngine.snapshot(),
      toasts: [],
      viewMode: 'replay',
      evidenceFor: null,
    });
  },

  setSpeed: (speed) => {
    get().source?.setSpeed(speed);
    set({ playSpeed: speed });
  },

  dismissToast: (id) => {
    set({ toasts: get().toasts.filter(t => t.id !== id) });
  },
}));

function handleToken(
  token: StreamToken,
  set: (fn: (s: MeetingStore) => Partial<MeetingStore>) => void,
  get: () => MeetingStore,
) {
  const participantName = (pid: string) =>
    get().participants.find(p => p.id === pid)?.name ?? pid;

  if (token.kind === 'river') {
    influence.ingest(token);
    const participation = influence.snapshot();
    const alert = alertEngine.evaluateRiver(participation, participantName);
    set(s => ({
      riverTokens: [...s.riverTokens, token],
      participation,
      toasts: alert ? [...s.toasts, alert] : s.toasts,
    }));
    return;
  }

  if (token.kind === 'pulse') {
    topicsEngine.ingest(token);
    const topicState = topicsEngine.snapshot();
    const alert = alertEngine.evaluatePulse(topicState);
    set(s => ({
      pulseTokens: [...s.pulseTokens, token],
      topicState,
      toasts: alert ? [...s.toasts, alert] : s.toasts,
    }));
    return;
  }

  // fracture
  conceptsEngine.ingest(token);
  const conceptsState = conceptsEngine.snapshot();
  const alert = alertEngine.evaluateFracture(conceptsState);
  set(s => ({
    fractureTokens: [...s.fractureTokens, token],
    conceptsState,
    toasts: alert ? [...s.toasts, alert] : s.toasts,
  }));
}

// Selectors
export const useActiveScenario = () =>
  useMeetingStore(s => s.scenarios.find(sc => sc.id === s.activeScenario));
