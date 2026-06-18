export interface RiverTooltipInput {
  speakerName: string;
  label: string;
  type: 'new' | 'build' | 'redirect';
  targetName?: string;   // resolved name of the build target, if any
  orphaned: boolean;
  heuristic: boolean;    // token.degraded — file mode classifies "build" as turn-adjacency
}

// Heuristic (file) mode classifies a "build" as turn-adjacency (spoke right
// after someone), so it says "replied after". Authored (scenario) builds are
// real, so they keep "builds on". Redirect/new wording is shared.
export function riverNodeTooltip(i: RiverTooltipInput): string {
  let info: string;
  if (i.type === 'build') {
    const name = i.targetName ?? '?';
    info = i.heuristic ? `↳ replied after ${name}` : `→ builds on ${name}`;
  } else if (i.type === 'redirect') {
    info = '↺ redirect';
  } else {
    info = '● new point';
  }
  const orphan = i.orphaned
    ? (i.heuristic ? ' (no one replied after)' : ' (no one built on this)')
    : '';
  return `${i.speakerName}: "${i.label}" ${info}${orphan}`;
}
