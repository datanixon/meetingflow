import type {
  TokenSource,
  StreamToken,
  SourceContext,
  TokenKind,
} from './types';
import type { ExtractionResult } from '../extraction/types';
import { dueUntil } from './fileTimeline';

export class FileSource implements TokenSource {
  private context: SourceContext;
  private ordered: StreamToken[];
  private startSecs: number[];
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

  constructor(result: ExtractionResult) {
    this.context = result.context;
    this.ordered = [...result.tokens].sort((a, b) => a.startSec - b.startSec);
    this.startSecs = this.ordered.map(t => t.startSec);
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
    this.ctxCb?.(this.context);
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

    const next = dueUntil(this.startSecs, this.nextIndex, ms);
    for (let i = this.nextIndex; i < next; i++) {
      this.tokenCb?.(this.ordered[i]);
    }
    this.nextIndex = next;

    if (this.nextIndex >= this.ordered.length) {
      this.playing = false;
      this.completeCb?.();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };
}
