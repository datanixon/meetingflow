import type { Topic } from '../store/types';
import type { PulseToken, TopicState } from '../sources/types';
import { DOMINANCE_TOPIC } from './thresholds';
import { normalizedEntropy, temporalTopicDrift, relativeDominance } from './metrics';

export class StreamingTopics {
  private topics: Topic[] = [];
  private tokenBuffer: PulseToken[] = [];
  private firstMention: Record<string, number> = {};
  private lastMention: Record<string, number> = {};
  private latestSec = 0;
  private dominantTopic: string | undefined;
  private dominantSinceSec: number | undefined;

  setTopics(topics: Topic[]) {
    this.topics = topics;
    this.reset();
  }

  reset() {
    this.tokenBuffer = [];
    this.firstMention = {};
    this.lastMention = {};
    this.latestSec = 0;
    this.dominantTopic = undefined;
    this.dominantSinceSec = undefined;
  }

  ingest(token: PulseToken) {
    this.tokenBuffer.push(token);
    this.latestSec = Math.max(this.latestSec, token.startSec);
    if (!(token.topic in this.firstMention)) {
      this.firstMention[token.topic] = token.startSec;
    }
    this.lastMention[token.topic] = token.startSec;

    const shares = this.computeShares();
    const leader = Object.entries(shares).sort((a, b) => b[1] - a[1])[0];
    if (leader && relativeDominance(leader[1], this.topics.length) >= DOMINANCE_TOPIC) {
      if (this.dominantTopic !== leader[0]) {
        this.dominantTopic = leader[0];
        this.dominantSinceSec = this.latestSec;
      }
    } else {
      this.dominantTopic = undefined;
      this.dominantSinceSec = undefined;
    }
  }

  private computeShares(): Record<string, number> {
    const totals: Record<string, number> = {};
    let sum = 0;
    this.topics.forEach(t => { totals[t.label] = 0; });
    for (const tok of this.tokenBuffer) {
      totals[tok.topic] = (totals[tok.topic] || 0) + tok.weight;
      sum += tok.weight;
    }
    if (sum === 0) return totals;
    const out: Record<string, number> = {};
    Object.keys(totals).forEach(k => { out[k] = totals[k] / sum; });
    return out;
  }

  snapshot(): TopicState {
    const shares = this.computeShares();
    const durations: Record<string, { firstSec: number; lastSec: number }> = {};
    Object.keys(this.firstMention).forEach(k => {
      durations[k] = {
        firstSec: this.firstMention[k],
        lastSec: this.lastMention[k] ?? this.firstMention[k],
      };
    });

    let driftScore = 0;
    if (this.tokenBuffer.length >= 2) {
      const first = this.tokenBuffer[0].topic;
      const last = this.tokenBuffer[this.tokenBuffer.length - 1].topic;
      driftScore = first === last ? 0 : 1;
    }

    return {
      shares,
      durations,
      driftScore,
      topicEntropy: normalizedEntropy(Object.values(shares)),
      topicDrift: temporalTopicDrift(this.tokenBuffer),
      dominantTopic: this.dominantTopic,
      dominantSinceSec: this.dominantSinceSec,
    };
  }

  tokens(): PulseToken[] {
    return [...this.tokenBuffer];
  }

  latestSessionSec(): number {
    return this.latestSec;
  }
}
