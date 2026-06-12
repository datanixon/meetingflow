import type { Concept } from '../store/types';
import type { FractureToken, ConceptsState, ConceptSnapshot } from '../sources/types';

const ALIGNMENT_ALERT_THRESHOLD = 40;

const STATE_WEIGHTS: Record<Concept['state'], number> = {
  unified: 100,
  resolved: 100,
  merged: 75,
  bridged: 50,
  absorbed: 60,
  fractured: 10,
};

export class StreamingConcepts {
  private snapshots = new Map<string, ConceptSnapshot>();
  private latestSec = 0;
  private firstFracturedSec: number | null = null;

  setConcepts(concepts: Concept[]) {
    this.snapshots.clear();
    concepts.forEach(c => {
      this.snapshots.set(c.label, {
        id: c.id,
        label: c.label,
        x: c.x,
        y: c.y,
        state: 'unified',
        fragments: [],
        bridges: [],
        mentions: 0,
      });
    });
    this.latestSec = 0;
    this.firstFracturedSec = null;
  }

  reset() {
    this.snapshots.forEach(s => {
      s.state = 'unified';
      s.fragments = [];
      s.bridges = [];
      s.mentions = 0;
      s.mergeLabel = undefined;
    });
    this.latestSec = 0;
    this.firstFracturedSec = null;
  }

  ingest(token: FractureToken) {
    this.latestSec = Math.max(this.latestSec, token.startSec);
    const snap = this.snapshots.get(token.concept);
    if (!snap) return;

    switch (token.action) {
      case 'use':
        snap.mentions += 1;
        break;
      case 'fracture':
        snap.state = 'fractured';
        snap.fragments = token.fragments || [];
        break;
      case 'bridge':
        if (snap.state === 'fractured') snap.state = 'bridged';
        snap.bridges = token.bridgeConcepts || [];
        break;
      case 'merge':
        snap.state = 'merged';
        snap.mergeLabel = token.mergeTarget;
        break;
      case 'resolve':
        snap.state = 'resolved';
        break;
    }

    const score = this.computeAlignment();
    if (score < ALIGNMENT_ALERT_THRESHOLD) {
      if (this.firstFracturedSec === null) this.firstFracturedSec = this.latestSec;
    } else {
      this.firstFracturedSec = null;
    }
  }

  private computeAlignment(): number {
    const snaps = Array.from(this.snapshots.values());
    if (snaps.length === 0) return 100;
    const total = snaps.reduce((sum, s) => sum + (STATE_WEIGHTS[s.state] ?? 50), 0);
    return Math.round(total / snaps.length);
  }

  snapshot(): ConceptsState {
    const snaps = Array.from(this.snapshots.values());
    const alignmentScore = this.computeAlignment();
    const fracturedCount = snaps.filter(s => s.state === 'fractured').length;
    return {
      snapshots: snaps.map(s => ({ ...s })),
      alignmentScore,
      fracturedCount,
      unresolvedFracturedSinceSec: this.firstFracturedSec ?? undefined,
    };
  }
}
