import type { Scenario, MeetingEvent } from '../store/types';
import type {
  TokenSource,
  StreamToken,
  SourceContext,
  TokenKind,
  RiverToken,
  PulseToken,
  FractureToken,
} from './types';

const MINUTE_SEC = 60;
const EMISSION_INTERVAL_MS = 800;

function eventToToken(ev: MeetingEvent): StreamToken {
  const startSec = ev.t * MINUTE_SEC;
  if (ev.kind === 'river') {
    const tok: RiverToken = {
      kind: 'river',
      id: ev.id,
      speaker: ev.speaker,
      type: ev.type,
      target: ev.target,
      label: ev.label,
      startSec,
      endSec: startSec + 8,
      isFinal: true,
    };
    return tok;
  }
  if (ev.kind === 'pulse') {
    const tok: PulseToken = {
      kind: 'pulse',
      topic: ev.topic,
      weight: ev.weight,
      marker: ev.marker,
      startSec,
    };
    return tok;
  }
  const tok: FractureToken = {
    kind: 'fracture',
    concept: ev.concept,
    action: ev.type,
    meaning: ev.meaning,
    fragments: ev.fragments,
    bridgeConcepts: ev.bridgeConcepts,
    mergeTarget: ev.mergeTarget,
    speaker: ev.speaker,
    startSec,
  };
  return tok;
}

export class ScenarioSource implements TokenSource {
  private scenario: Scenario;
  private ordered: StreamToken[];
  private nextIndex = 0;
  private speed = 1;
  private playing = false;
  private playbackStartPerf = 0;
  private accumulatedMs = 0;
  private rafId: number | null = null;

  private tokenCb: ((t: StreamToken) => void) | null = null;
  private ctxCb: ((ctx: SourceContext) => void) | null = null;
  private elapsedCb: ((s: number) => void) | null = null;
  private completeCb: (() => void) | null = null;

  constructor(scenario: Scenario) {
    this.scenario = scenario;
    this.ordered = [...scenario.events]
      .sort((a, b) => a.t - b.t)
      .map(eventToToken);
  }

  supportedKinds(): TokenKind[] {
    const kinds = new Set<TokenKind>();
    this.ordered.forEach(t => kinds.add(t.kind));
    return Array.from(kinds);
  }

  onToken(cb: (t: StreamToken) => void) { this.tokenCb = cb; }
  onContext(cb: (ctx: SourceContext) => void) { this.ctxCb = cb; }
  onElapsed(cb: (s: number) => void) { this.elapsedCb = cb; }
  onComplete(cb: () => void) { this.completeCb = cb; }

  start() {
    const lastStartSec = this.ordered.length > 0
      ? this.ordered[this.ordered.length - 1].startSec
      : 0;
    this.ctxCb?.({
      participants: this.scenario.participants,
      topics: this.scenario.topics || [],
      concepts: this.scenario.concepts || [],
      scenarioTitle: this.scenario.title,
      scenarioInsight: this.scenario.insight,
      scenarioMetaphor: this.scenario.metaphor,
      sessionDurationSec: lastStartSec + 30,
    });
    this.nextIndex = 0;
    this.accumulatedMs = 0;
    this.elapsedCb?.(0);
    this.resume();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.accumulatedMs += (performance.now() - this.playbackStartPerf) * this.speed;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    if (this.playing) return;
    if (this.nextIndex >= this.ordered.length) return;
    this.playing = true;
    this.playbackStartPerf = performance.now();
    this.loop();
  }

  stop() {
    this.pause();
    this.nextIndex = 0;
    this.accumulatedMs = 0;
    this.elapsedCb?.(0);
  }

  setSpeed(mult: number) {
    if (this.playing) {
      this.accumulatedMs += (performance.now() - this.playbackStartPerf) * this.speed;
      this.playbackStartPerf = performance.now();
    }
    this.speed = mult;
  }

  private currentPlaybackMs(): number {
    if (!this.playing) return this.accumulatedMs;
    return this.accumulatedMs + (performance.now() - this.playbackStartPerf) * this.speed;
  }

  private loop = () => {
    if (!this.playing) return;
    const ms = this.currentPlaybackMs();
    this.elapsedCb?.(ms / 1000);

    while (this.nextIndex < this.ordered.length) {
      const scheduled = this.nextIndex * EMISSION_INTERVAL_MS;
      if (ms >= scheduled) {
        this.tokenCb?.(this.ordered[this.nextIndex]);
        this.nextIndex++;
      } else {
        break;
      }
    }

    if (this.nextIndex >= this.ordered.length) {
      this.playing = false;
      this.completeCb?.();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };
}
