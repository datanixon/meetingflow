import { describe, it, expect } from 'vitest';
import { hasDisagreementCue } from './disagreementCue';

describe('hasDisagreementCue', () => {
  it('detects a cue word', () => {
    expect(hasDisagreementCue('but velocity favors code quality')).toBe(true);
  });

  it('returns false with no cue', () => {
    expect(hasDisagreementCue('velocity means shipping fast')).toBe(false);
  });

  it('is case-insensitive and word-bounded', () => {
    expect(hasDisagreementCue('BUT we disagree here')).toBe(true);
    expect(hasDisagreementCue('rebutted the claim')).toBe(false); // "rebutted" !== "but"
  });
});
