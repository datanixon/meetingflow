import { describe, it, expect } from 'vitest';
import { validateTokens } from './validateTokens';
import type { StreamToken } from '../sources/types';

const ev = (idx: number[]) => ({ sourceIndices: idx, quote: 'said something' });

describe('validateTokens', () => {
  it('keeps a pulse token with evidence', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([t]);
  });

  it('drops a token with no evidence', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0 };
    expect(validateTokens([t])).toEqual([]);
  });

  it('drops a token whose quote is empty/whitespace', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0, evidence: { sourceIndices: [0], quote: '  ' } };
    expect(validateTokens([t])).toEqual([]);
  });

  it('drops a fracture-action token citing fewer than 2 utterances', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([]);
  });

  it('keeps a fracture-action token citing 2+ utterances', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 0, evidence: ev([0, 1]) };
    expect(validateTokens([t])).toEqual([t]);
  });

  it('keeps a fracture use token citing a single utterance', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'use', startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([t]);
  });
});
