import { DeepgramClient } from '@deepgram/sdk';
import type {
  TokenSource,
  StreamToken,
  SourceContext,
  TokenKind,
  RiverToken,
} from './types';
import type { Participant } from '../store/types';

const SPEAKER_COLORS = ['#c0392b', '#e67e22', '#d4a017', '#8b7355', '#a0522d', '#cd5c5c'];

interface DeepgramWord {
  word: string;
  start: number;
  end: number;
  speaker?: number;
}

interface DeepgramResults {
  is_final?: boolean;
  channel?: {
    alternatives?: Array<{ words?: DeepgramWord[] }>;
  };
}

type SocketHandle = {
  sendMedia(data: ArrayBufferLike | Blob | ArrayBufferView): void;
  close(): void;
  on(event: 'message', cb: (msg: unknown) => void): void;
  on(event: 'error', cb: (err: Error) => void): void;
};

export class LiveAudioSource implements TokenSource {
  private file: File;
  private apiKey: string;
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private recorder: MediaRecorder | null = null;
  private socket: SocketHandle | null = null;
  private speakerIds = new Map<number, Participant>();
  private playbackStartPerf = 0;
  private accumulatedMs = 0;
  private playing = false;
  private speed = 1;
  private elapsedRafId: number | null = null;

  private tokenCb: ((t: StreamToken) => void) | null = null;
  private ctxCb: ((ctx: SourceContext) => void) | null = null;
  private elapsedCb: ((s: number) => void) | null = null;
  private completeCb: (() => void) | null = null;

  constructor(file: File, apiKey: string) {
    this.file = file;
    this.apiKey = apiKey;
  }

  supportedKinds(): TokenKind[] {
    return ['river'];
  }

  onToken(cb: (t: StreamToken) => void) { this.tokenCb = cb; }
  onContext(cb: (ctx: SourceContext) => void) { this.ctxCb = cb; }
  onElapsed(cb: (s: number) => void) { this.elapsedCb = cb; }
  onComplete(cb: () => void) { this.completeCb = cb; }

  async start() {
    this.emitContext();

    this.audioEl = new Audio(URL.createObjectURL(this.file));
    this.audioEl.addEventListener('ended', () => {
      this.playing = false;
      this.completeCb?.();
      this.socket?.close();
    });

    const client = new DeepgramClient({ apiKey: this.apiKey });
    const socket = await client.listen.v1.connect({
      Authorization: `Token ${this.apiKey}`,
      model: 'nova-3',
      diarize: 'true',
      punctuate: 'true',
      interim_results: 'true',
      smart_format: 'true',
      encoding: 'opus',
    });

    this.socket = socket as unknown as SocketHandle;

    this.socket.on('message', (msg: unknown) => {
      const data = msg as DeepgramResults;
      if (!data.is_final) return;
      const words = data.channel?.alternatives?.[0]?.words ?? [];
      words.forEach(w => this.emitWord(w));
    });

    this.socket.on('error', (err: Error) => {
      console.error('[LiveAudioSource] deepgram error', err);
    });

    this.beginStreaming();
  }

  private beginStreaming() {
    if (!this.audioEl) return;
    this.audioCtx = new AudioContext();
    const srcNode = this.audioCtx.createMediaElementSource(this.audioEl);
    const destination = this.audioCtx.createMediaStreamDestination();
    srcNode.connect(destination);
    srcNode.connect(this.audioCtx.destination);

    this.recorder = new MediaRecorder(destination.stream, { mimeType: 'audio/webm;codecs=opus' });
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.socket?.sendMedia(e.data);
    };
    this.recorder.start(250);
    this.audioEl.play().catch(err => console.error('[LiveAudioSource] play failed', err));
    this.playing = true;
    this.playbackStartPerf = performance.now();
    this.tickElapsed();
  }

  private tickElapsed = () => {
    if (!this.playing) return;
    const ms = this.currentPlaybackMs();
    this.elapsedCb?.(ms / 1000);
    this.elapsedRafId = requestAnimationFrame(this.tickElapsed);
  };

  private currentPlaybackMs(): number {
    if (!this.playing) return this.accumulatedMs;
    return this.accumulatedMs + (performance.now() - this.playbackStartPerf) * this.speed;
  }

  private emitWord(w: DeepgramWord) {
    const speakerIdx = w.speaker ?? 0;
    this.ensureSpeaker(speakerIdx);
    const id = `speaker_${speakerIdx}`;
    const tok: RiverToken = {
      kind: 'river',
      speaker: id,
      type: 'new',
      label: w.word,
      startSec: w.start,
      endSec: w.end,
      isFinal: true,
    };
    this.tokenCb?.(tok);
  }

  private ensureSpeaker(idx: number) {
    if (this.speakerIds.has(idx)) return;
    const id = `speaker_${idx}`;
    const p: Participant = {
      id,
      name: `Speaker ${idx + 1}`,
      color: SPEAKER_COLORS[idx % SPEAKER_COLORS.length],
    };
    this.speakerIds.set(idx, p);
    this.emitContext();
  }

  private emitContext() {
    this.ctxCb?.({
      participants: Array.from(this.speakerIds.values()),
      topics: [],
      concepts: [],
      sessionDurationSec: 0,
    });
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.accumulatedMs += (performance.now() - this.playbackStartPerf) * this.speed;
    this.audioEl?.pause();
    if (this.elapsedRafId !== null) cancelAnimationFrame(this.elapsedRafId);
  }

  resume() {
    if (this.playing) return;
    this.playing = true;
    this.playbackStartPerf = performance.now();
    this.audioEl?.play().catch(console.error);
    this.tickElapsed();
  }

  stop() {
    this.pause();
    this.recorder?.stop();
    this.socket?.close();
    this.audioCtx?.close().catch(() => {});
    this.audioEl = null;
    this.audioCtx = null;
    this.recorder = null;
    this.socket = null;
    this.accumulatedMs = 0;
    this.elapsedCb?.(0);
  }

  setSpeed(mult: number) {
    this.speed = mult;
    if (this.audioEl) this.audioEl.playbackRate = mult;
  }
}
