import type { Participant } from '../store/types';
import type { RiverToken, ParticipationState } from '../sources/types';
import { WINDOW_SEC, DOMINANCE_FLOOR_ALERT } from './thresholds';
import { relativeDominance } from './metrics';

interface Entry {
  speaker: string;
  durationSec: number;
  startSec: number;
  endSec: number;
}

export class StreamingInfluence {
  private participants: Participant[] = [];
  private entries: Entry[] = [];
  private imbalanceFirstAboveSec: number | null = null;
  private lastSeenSec = 0;

  setParticipants(participants: Participant[]) {
    this.participants = participants;
    this.reset();
  }

  reset() {
    this.entries = [];
    this.imbalanceFirstAboveSec = null;
    this.lastSeenSec = 0;
  }

  ingest(token: RiverToken) {
    const duration = Math.max(1, token.endSec - token.startSec);
    this.entries.push({
      speaker: token.speaker,
      durationSec: duration,
      startSec: token.startSec,
      endSec: token.endSec,
    });
    this.lastSeenSec = Math.max(this.lastSeenSec, token.endSec);
    this.updateImbalance();
  }

  private updateImbalance() {
    const relDom = this.computeShares().relativeDominance;
    if (relDom >= DOMINANCE_FLOOR_ALERT) {
      if (this.imbalanceFirstAboveSec === null) {
        this.imbalanceFirstAboveSec = this.lastSeenSec;
      }
    } else {
      this.imbalanceFirstAboveSec = null;
    }
  }

  private computeShares() {
    const total: Record<string, number> = {};
    const windowed: Record<string, number> = {};
    this.participants.forEach(p => {
      total[p.id] = 0;
      windowed[p.id] = 0;
    });

    const windowCutoff = this.lastSeenSec - WINDOW_SEC;
    let totalSum = 0;
    let windowSum = 0;

    for (const e of this.entries) {
      if (!(e.speaker in total)) {
        total[e.speaker] = 0;
        windowed[e.speaker] = 0;
      }
      total[e.speaker] += e.durationSec;
      totalSum += e.durationSec;
      if (e.endSec >= windowCutoff) {
        const overlap = Math.max(0, e.endSec - Math.max(e.startSec, windowCutoff));
        windowed[e.speaker] += overlap;
        windowSum += overlap;
      }
    }

    const totalShare: Record<string, number> = {};
    const windowShare: Record<string, number> = {};
    Object.keys(total).forEach(id => {
      totalShare[id] = totalSum > 0 ? total[id] / totalSum : 0;
      windowShare[id] = windowSum > 0 ? windowed[id] / windowSum : 0;
    });

    const dominantSpeaker = Object.entries(windowShare)
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    const imbalance = dominantSpeaker ? windowShare[dominantSpeaker] : 0;
    const relDom = relativeDominance(imbalance, this.participants.length);

    return { totalShare, windowShare, dominantSpeaker, imbalance, relativeDominance: relDom };
  }

  snapshot(): ParticipationState {
    const base = this.computeShares();
    const sustainedSec = this.imbalanceFirstAboveSec !== null
      ? Math.max(0, this.lastSeenSec - this.imbalanceFirstAboveSec)
      : 0;
    return { ...base, imbalanceAboveThresholdSec: sustainedSec };
  }

  tokens(): RiverToken[] {
    return this.entries.map(e => ({
      kind: 'river',
      speaker: e.speaker,
      type: 'new',
      startSec: e.startSec,
      endSec: e.endSec,
      isFinal: true,
    }));
  }
}
