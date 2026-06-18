import { describe, it, expect } from 'vitest';
import { riverNodeTooltip } from './riverTooltip';

describe('riverNodeTooltip', () => {
  it('authored build says "builds on"', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'adds detail', type: 'build', targetName: 'Alice', orphaned: false, heuristic: false }))
      .toBe('Bob: "adds detail" → builds on Alice');
  });

  it('heuristic build says "replied after"', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'adds detail', type: 'build', targetName: 'Alice', orphaned: false, heuristic: true }))
      .toBe('Bob: "adds detail" ↳ replied after Alice');
  });

  it('build with no target falls back to ?', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'x', type: 'build', orphaned: false, heuristic: true }))
      .toBe('Bob: "x" ↳ replied after ?');
  });

  it('redirect and new are mode-independent', () => {
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'redirect', orphaned: false, heuristic: true }))
      .toBe('A: "l" ↺ redirect');
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: false, heuristic: false }))
      .toBe('A: "l" ● new point');
  });

  it('orphan suffix differs by mode', () => {
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: true, heuristic: false }))
      .toBe('A: "l" ● new point (no one built on this)');
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: true, heuristic: true }))
      .toBe('A: "l" ● new point (no one replied after)');
  });
});
