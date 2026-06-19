import type { ParticipationState, TopicState, ConceptsState } from '../sources/types';
import type { TabId } from '../store/types';
import {
  SUSTAINED_IMBALANCE_SEC,
  SUSTAINED_DOMINANT_TOPIC_SEC,
  COOLDOWN_MS,
  ALIGNMENT_ALERT_THRESHOLD,
} from './thresholds';

export type AlertKind = 'river' | 'pulse' | 'fracture';

export interface AlertFiring {
  id: string;
  kind: AlertKind;
  message: string;
  lens: TabId;
  at: number;
}

export class AlertEngine {
  private lastFiredAt: Record<AlertKind, number> = {
    river: 0,
    pulse: 0,
    fracture: 0,
  };

  reset() {
    this.lastFiredAt = { river: 0, pulse: 0, fracture: 0 };
  }

  evaluateRiver(
    state: ParticipationState,
    participantName: (id: string) => string,
  ): AlertFiring | null {
    if (state.imbalanceAboveThresholdSec < SUSTAINED_IMBALANCE_SEC) return null;
    if (!this.canFire('river')) return null;
    if (!state.dominantSpeaker) return null;
    const pct = Math.round(state.imbalance * 100);
    this.markFired('river');
    return {
      id: `river-${Date.now()}`,
      kind: 'river',
      lens: 'river',
      message: `${participantName(state.dominantSpeaker)} has held the floor for ${pct}% of the last 2 minutes.`,
      at: Date.now(),
    };
  }

  evaluatePulse(state: TopicState): AlertFiring | null {
    if (!state.dominantTopic || state.dominantSinceSec === undefined) return null;
    const pct = Math.round((state.shares[state.dominantTopic] ?? 0) * 100);
    const sessionSec = Object.values(state.durations)
      .reduce((max, d) => Math.max(max, d.lastSec), 0);
    const sustained = sessionSec - state.dominantSinceSec;
    if (sustained < SUSTAINED_DOMINANT_TOPIC_SEC) return null;
    if (!this.canFire('pulse')) return null;
    this.markFired('pulse');
    const minutes = Math.round(sustained / 60);
    return {
      id: `pulse-${Date.now()}`,
      kind: 'pulse',
      lens: 'pulse',
      message: `Topic "${state.dominantTopic}" has consumed ${pct}% of attention for the last ${minutes} minutes.`,
      at: Date.now(),
    };
  }

  evaluateFracture(state: ConceptsState): AlertFiring | null {
    if (state.alignmentScore >= ALIGNMENT_ALERT_THRESHOLD) return null;
    if (!this.canFire('fracture')) return null;
    this.markFired('fracture');
    return {
      id: `fracture-${Date.now()}`,
      kind: 'fracture',
      lens: 'fracture',
      message: `${state.fracturedCount} concepts have fractured without resolution. Alignment score is ${state.alignmentScore}.`,
      at: Date.now(),
    };
  }

  private canFire(kind: AlertKind): boolean {
    return Date.now() - this.lastFiredAt[kind] >= COOLDOWN_MS;
  }

  private markFired(kind: AlertKind) {
    this.lastFiredAt[kind] = Date.now();
  }
}
