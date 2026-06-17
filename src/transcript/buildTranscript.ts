import type { StreamToken, RiverToken } from '../sources/types';
import type { Participant } from '../store/types';
import type { Utterance } from '../intake/types';

export interface TranscriptEntry {
  key: string;           // stable React key
  timeSec?: number;      // MM:SS stamp; undefined when the source has no timing
  speaker?: string;      // resolved display name (undefined for topic-only pulse)
  text: string;          // utterance text OR humanized token label
  tag?: string;          // e.g. "new", "build→Alex", "redirect", "fracture", "w2"
  token?: StreamToken;   // token to pass to showEvidence on click (undefined = not clickable)
  cited?: boolean;       // file mode: cited by the current token (drives highlight)
}

function nameOf(participants: Participant[]) {
  const m = new Map(participants.map(p => [p.id, p.name]));
  return (id?: string): string | undefined => (id ? m.get(id) ?? id : undefined);
}

// Scenario tokens carry no `evidence`; give every entry's token a synthetic one
// so the existing EvidenceDrawer (which reads evidenceFor.evidence) is never blank.
function withEvidence(token: StreamToken, quote: string): StreamToken {
  if (token.evidence) return token;
  return { ...token, evidence: { sourceIndices: [], quote } } as StreamToken;
}

export function buildScenarioTranscript(
  tokens: StreamToken[],
  participants: Participant[],
): TranscriptEntry[] {
  const name = nameOf(participants);
  const riverById = new Map<string, RiverToken>();
  tokens.forEach(t => { if (t.kind === 'river' && t.id) riverById.set(t.id, t); });

  const sorted = [...tokens].sort((a, b) => a.startSec - b.startSec);

  return sorted.map((token, i) => {
    let speaker: string | undefined;
    let text = '';
    let tag: string | undefined;

    if (token.kind === 'river') {
      speaker = name(token.speaker);
      text = token.label ?? '';
      if (token.type === 'new') tag = 'new';
      else if (token.type === 'redirect') tag = 'redirect';
      else {
        const tgt = token.target ? riverById.get(token.target) : undefined;
        tag = `build→${name(tgt?.speaker) ?? '?'}`;
      }
    } else if (token.kind === 'pulse') {
      text = token.marker ? `${token.topic} (${token.marker})` : token.topic;
      tag = `w${token.weight}`;
    } else {
      speaker = name(token.speaker);
      text = token.meaning ?? token.concept;
      tag = token.action;
    }

    return {
      key: `scn-${i}`,
      timeSec: token.startSec,
      speaker,
      text,
      tag,
      token: withEvidence(token, text),
    };
  });
}

export function buildFileTranscript(
  utterances: Utterance[],
  tokens: StreamToken[],
  currentToken: StreamToken | null,
): TranscriptEntry[] {
  // First token that cites each utterance index → click target for that line.
  const citing = new Map<number, StreamToken>();
  tokens.forEach(t => {
    t.evidence?.sourceIndices.forEach(idx => {
      if (!citing.has(idx)) citing.set(idx, t);
    });
  });

  const currentCited = new Set(currentToken?.evidence?.sourceIndices ?? []);

  return utterances.map(u => ({
    key: `utt-${u.index}`,
    timeSec: u.startSec,
    speaker: u.speaker,
    text: u.text,
    token: citing.get(u.index),
    cited: currentCited.has(u.index),
  }));
}
