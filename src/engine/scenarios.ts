import type { Scenario, Participant, RiverEvent, PulseEvent, FractureEvent, MeetingEvent, Topic, Concept } from '../store/types';
import { riverPalette, pulsePalette } from '../viz/palettes';

// --- River Delta Participants ---
const riverParticipants: Participant[] = [
  { id: 'A', name: 'Alex',   color: riverPalette.participants[0], discipline: 'product' },
  { id: 'B', name: 'Blake',  color: riverPalette.participants[1], discipline: 'engineering' },
  { id: 'C', name: 'Casey',  color: riverPalette.participants[2], discipline: 'design' },
  { id: 'D', name: 'Dana',   color: riverPalette.participants[3], discipline: 'product' },
  { id: 'E', name: 'Ellis',  color: riverPalette.participants[4], discipline: 'engineering' },
  { id: 'F', name: 'Finley', color: riverPalette.participants[5], discipline: 'design' },
  { id: 'G', name: 'Gray',   color: riverPalette.participants[6], discipline: 'leadership' },
  { id: 'H', name: 'Harper', color: riverPalette.participants[7], discipline: 'leadership' },
];

// Helper to convert raw event arrays to typed RiverEvents with string IDs
function makeRiverEvents(
  raw: Array<{ t: number; s: string; type: 'new' | 'build' | 'redirect'; target?: number; label: string }>
): RiverEvent[] {
  // First pass: assign IDs
  const events: RiverEvent[] = raw.map((ev, i) => ({
    id: `river-${i}`,
    t: ev.t,
    speaker: ev.s,
    timestamp: Date.now(),
    kind: 'river' as const,
    type: ev.type,
    label: ev.label,
    target: undefined,
  }));

  // Second pass: resolve target indices to IDs
  raw.forEach((ev, i) => {
    if (ev.target !== undefined) {
      events[i].target = events[ev.target].id;
    }
  });

  return events;
}

// --- Scenario 1: The Usual Suspects ---
const usualSuspectsEvents = makeRiverEvents([
  { t: 1, s:'A', type:'new',      label:'Opens: Q3 numbers are down' },
  { t: 2, s:'B', type:'new',      label:'Jumps to hiring plan' },
  { t: 3, s:'A', type:'new',      label:'Pivots to budget model' },
  { t: 4, s:'C', type:'build',    target:0, label:'Adds context on Q3 dip' },
  { t: 5, s:'A', type:'new',      label:'Mentions competitor launch' },
  { t: 6, s:'B', type:'new',      label:'New topic: team reorg' },
  { t: 7, s:'A', type:'redirect', label:'Back to numbers' },
  { t: 8, s:'B', type:'new',      label:'Headcount freeze idea' },
  { t: 9, s:'D', type:'new',      label:'Asks about timeline' },
  { t:10, s:'A', type:'new',      label:'Ignores, talks pricing' },
  { t:11, s:'B', type:'build',    target:7, label:'Builds on headcount' },
  { t:12, s:'A', type:'new',      label:'New: customer churn data' },
  { t:13, s:'C', type:'new',      label:'Suggests customer survey' },
  { t:14, s:'A', type:'new',      label:'Disagrees, more data first' },
  { t:15, s:'B', type:'new',      label:'Mentions board meeting' },
  { t:16, s:'E', type:'new',      label:'Tries: retention metrics' },
  { t:17, s:'A', type:'new',      label:'Overrides with revenue view' },
  { t:18, s:'B', type:'build',    target:14, label:'Agrees on data-first' },
  { t:19, s:'A', type:'new',      label:'Action item suggestion' },
  { t:20, s:'C', type:'build',    target:18, label:'Supports data approach' },
  { t:21, s:'A', type:'new',      label:'Shifts to next quarter' },
  { t:22, s:'B', type:'new',      label:'Resource allocation' },
  { t:23, s:'A', type:'redirect', label:'Circles back to churn' },
  { t:24, s:'F', type:'new',      label:'First words: asks for clarity' },
  { t:25, s:'A', type:'new',      label:'Answers briefly, moves on' },
  { t:26, s:'B', type:'new',      label:'Wraps: let\'s table this' },
]);

// --- Scenario 2: The Quiet Redirect ---
const quietRedirectEvents = makeRiverEvents([
  { t: 1, s:'A', type:'new',      label:'Opens: migration timeline' },
  { t: 2, s:'B', type:'build',    target:0, label:'Agrees on urgency' },
  { t: 3, s:'A', type:'new',      label:'Proposes phased rollout' },
  { t: 4, s:'B', type:'build',    target:2, label:'Adds risk factors' },
  { t: 5, s:'A', type:'new',      label:'Discusses team capacity' },
  { t: 6, s:'B', type:'new',      label:'Mentions vendor options' },
  { t: 7, s:'A', type:'build',    target:5, label:'Doubles down on capacity' },
  { t: 8, s:'C', type:'new',      label:'Quick question on scope' },
  { t: 9, s:'A', type:'new',      label:'Answers, expands scope' },
  { t:10, s:'B', type:'build',    target:8, label:'Adds scope concern' },
  { t:11, s:'A', type:'new',      label:'Pushes for speed' },
  { t:12, s:'B', type:'new',      label:'Cost analysis needed' },
  { t:13, s:'A', type:'build',    target:11, label:'Speed over analysis' },
  { t:14, s:'D', type:'redirect', label:'We\'re solving the wrong problem' },
  { t:15, s:'E', type:'build',    target:13, label:'Agrees with Dana' },
  { t:16, s:'C', type:'build',    target:13, label:'Dana\'s right, reframe' },
  { t:17, s:'F', type:'build',    target:13, label:'This changes the scope' },
  { t:18, s:'A', type:'build',    target:13, label:'Pauses... agrees' },
  { t:19, s:'B', type:'build',    target:13, label:'Pivots to Dana\'s frame' },
  { t:20, s:'G', type:'build',    target:13, label:'Adds implementation idea' },
  { t:21, s:'D', type:'new',      label:'Proposes new success criteria' },
  { t:22, s:'A', type:'build',    target:20, label:'Builds on new criteria' },
  { t:23, s:'C', type:'build',    target:20, label:'Maps to team goals' },
  { t:24, s:'E', type:'build',    target:20, label:'Timeline for new approach' },
  { t:25, s:'B', type:'build',    target:20, label:'Resources for new path' },
]);

// --- Scenario 3: The Echo Chamber ---
const echoChamberEvents = makeRiverEvents([
  { t: 1, s:'A', type:'new',      label:'Opens: platform strategy' },
  { t: 2, s:'B', type:'build',    target:0, label:'Expands on strategy' },
  { t: 3, s:'C', type:'build',    target:1, label:'Adds technical detail' },
  { t: 4, s:'D', type:'new',      label:'Customer feedback differs' },
  { t: 5, s:'A', type:'build',    target:2, label:'Continues internal thread' },
  { t: 6, s:'E', type:'new',      label:'Risk from competitor' },
  { t: 7, s:'B', type:'build',    target:4, label:'Reinforces A\'s direction' },
  { t: 8, s:'F', type:'new',      label:'Proposes user research' },
  { t: 9, s:'C', type:'build',    target:6, label:'Technical feasibility' },
  { t:10, s:'A', type:'build',    target:8, label:'Agrees with Casey' },
  { t:11, s:'G', type:'new',      label:'Budget constraint flag' },
  { t:12, s:'B', type:'build',    target:9, label:'Adds A\'s earlier point' },
  { t:13, s:'H', type:'new',      label:'Alternative approach idea' },
  { t:14, s:'C', type:'build',    target:11, label:'Wraps back to strategy' },
  { t:15, s:'A', type:'build',    target:13, label:'Synthesizes A-B-C view' },
  { t:16, s:'D', type:'new',      label:'Restates customer concern' },
  { t:17, s:'B', type:'build',    target:14, label:'Agrees with synthesis' },
  { t:18, s:'E', type:'new',      label:'Competitor data point' },
  { t:19, s:'C', type:'build',    target:16, label:'Plans next steps' },
  { t:20, s:'A', type:'build',    target:18, label:'Locks in direction' },
  { t:21, s:'F', type:'new',      label:'Still advocates research' },
  { t:22, s:'B', type:'build',    target:19, label:'Final agreement' },
]);

// --- Scenario 4: The Healthy Meeting ---
const healthyMeetingEvents = makeRiverEvents([
  { t: 1, s:'A', type:'new',      label:'Frames the problem' },
  { t: 2, s:'D', type:'build',    target:0, label:'Adds customer angle' },
  { t: 3, s:'F', type:'build',    target:1, label:'Connects to data' },
  { t: 4, s:'B', type:'new',      label:'Introduces constraint' },
  { t: 5, s:'E', type:'build',    target:3, label:'Workaround for constraint' },
  { t: 6, s:'C', type:'build',    target:2, label:'Merges data + customer' },
  { t: 7, s:'G', type:'new',      label:'Risk flag from ops' },
  { t: 8, s:'A', type:'build',    target:6, label:'Acknowledges risk' },
  { t: 9, s:'H', type:'build',    target:5, label:'Expands workaround' },
  { t:10, s:'D', type:'redirect', label:'Reframes around user need' },
  { t:11, s:'B', type:'build',    target:9, label:'Adjusts constraint view' },
  { t:12, s:'F', type:'build',    target:10, label:'Timeline implication' },
  { t:13, s:'E', type:'new',      label:'Proposes phased approach' },
  { t:14, s:'C', type:'build',    target:12, label:'Maps phase 1 scope' },
  { t:15, s:'G', type:'build',    target:13, label:'Ops capacity for phase 1' },
  { t:16, s:'H', type:'build',    target:13, label:'Metrics for success' },
  { t:17, s:'A', type:'build',    target:15, label:'Synthesizes decision' },
  { t:18, s:'D', type:'build',    target:16, label:'Agrees on criteria' },
  { t:19, s:'B', type:'build',    target:16, label:'Commits resources' },
  { t:20, s:'F', type:'new',      label:'Flags follow-up item' },
  { t:21, s:'C', type:'build',    target:19, label:'Owns follow-up' },
  { t:22, s:'E', type:'build',    target:20, label:'Assigns action items' },
]);

// --- Export all scenarios ---
export const riverScenarios: Scenario[] = [
  {
    id: 'river-usual-suspects',
    title: 'The Usual Suspects',
    description: 'Three voices dominate the 45-minute meeting. They talk a lot but mostly make new points that don\'t connect. Five participants barely speak. The river reveals: high volume produces dry, disconnected tributaries. Nobody is building toward a decision.',
    insight: 'Volume without builds creates noise, not narrative. The three loudest participants produce the most orphaned contributions.',
    metaphor: 'river',
    participants: riverParticipants,
    events: usualSuspectsEvents,
  },
  {
    id: 'river-quiet-redirect',
    title: 'The Quiet Redirect',
    description: 'Two loud voices fill the room. Then Dana, who has been silent for 15 minutes, makes one observation that redirects the entire conversation. Others build on Dana\'s point. Volume collapses as a proxy for influence.',
    insight: 'Dana speaks twice in 45 minutes. Both contributions reshape the conversation. The river shows a thin tributary that suddenly becomes the main channel.',
    metaphor: 'river',
    participants: riverParticipants,
    events: quietRedirectEvents,
  },
  {
    id: 'river-echo-chamber',
    title: 'The Echo Chamber',
    description: 'Alex, Blake, and Casey form a closed loop. They build exclusively on each other\'s points. The other five participants make new contributions that nobody picks up. Two parallel rivers that never merge: one flowing, one evaporating.',
    insight: 'The in-group\'s river looks healthy in isolation. The visualization reveals that five voices are running dry. Influence is concentrated, not earned.',
    metaphor: 'river',
    participants: riverParticipants,
    events: echoChamberEvents,
  },
  {
    id: 'river-healthy-meeting',
    title: 'The Healthy Meeting',
    description: 'Contributions cross boundaries. Builds connect different participants. New points get picked up by someone outside the original speaker\'s orbit. The river braids: multiple tributaries weave together into a widening main channel.',
    insight: 'Volume and influence roughly correlate but no single voice dominates. Builds create a dense mesh, not a linear chain. This is what shared understanding looks like.',
    metaphor: 'river',
    participants: riverParticipants,
    events: healthyMeetingEvents,
  },
];

// ============================================================
// PULSE SCENARIOS
// ============================================================

const pulseTopicColors = pulsePalette.topics;

function makeTopics(labels: string[]): Topic[] {
  return labels.map((label, i) => ({
    id: `topic-${i}`,
    label,
    shortLabel: label.length > 12 ? label.slice(0, 10) + '..' : label,
    color: pulseTopicColors[i % pulseTopicColors.length],
  }));
}

function makePulseEvents(
  raw: Array<{ t: number; topic: string; weight: 1|2|3; label: string; marker?: string }>
): PulseEvent[] {
  return raw.map((ev, i) => ({
    id: `pulse-${i}`,
    t: ev.t,
    speaker: 'facilitator',
    timestamp: Date.now(),
    kind: 'pulse' as const,
    topic: ev.topic,
    weight: ev.weight,
    label: ev.label,
    marker: ev.marker,
  }));
}

// --- Pulse Scenario 1: The Runaway Train ---
const runawayTopics = makeTopics(['Strategy', 'Engineering', 'Timeline', 'Budget', 'Hiring']);
const runawayEvents = makePulseEvents([
  { t:1,  topic:'Strategy',    weight:3, label:'CEO opens with strategic vision' },
  { t:2,  topic:'Strategy',    weight:2, label:'VP elaborates market position' },
  { t:3,  topic:'Engineering', weight:1, label:'Brief tech feasibility mention' },
  { t:4,  topic:'Strategy',    weight:3, label:'Doubles down on strategy talk' },
  { t:5,  topic:'Strategy',    weight:2, label:'Competitive landscape analysis' },
  { t:7,  topic:'Timeline',    weight:1, label:'Someone asks about timeline', marker:'Timeline raised' },
  { t:8,  topic:'Strategy',    weight:3, label:'Ignored — back to strategy' },
  { t:10, topic:'Strategy',    weight:2, label:'Partnership opportunities' },
  { t:12, topic:'Budget',      weight:1, label:'Brief budget question' },
  { t:13, topic:'Strategy',    weight:3, label:'Strategy continues expanding' },
  { t:15, topic:'Strategy',    weight:2, label:'Market segments discussion' },
  { t:17, topic:'Engineering', weight:1, label:'Tech debt mentioned briefly' },
  { t:18, topic:'Strategy',    weight:3, label:'Back to vision statement' },
  { t:20, topic:'Hiring',      weight:1, label:'Hiring needs raised once' },
  { t:22, topic:'Strategy',    weight:2, label:'Wrapping up with more strategy' },
  { t:24, topic:'Strategy',    weight:2, label:'Final strategic priorities' },
  { t:25, topic:'Timeline',    weight:1, label:'Timeline asked again, dismissed' },
]);

// --- Pulse Scenario 2: The Pivot ---
const pivotTopics = makeTopics(['Architecture', 'Testing', 'User Research', 'Deployment', 'Support']);
const pivotEvents = makePulseEvents([
  { t:1,  topic:'Architecture', weight:3, label:'Team starts with architecture review' },
  { t:3,  topic:'Architecture', weight:2, label:'Microservices discussion' },
  { t:5,  topic:'Testing',      weight:2, label:'Testing strategy comes up' },
  { t:7,  topic:'Architecture', weight:2, label:'More architecture patterns' },
  { t:8,  topic:'User Research', weight:1, label:'PM mentions user feedback' },
  { t:10, topic:'User Research', weight:2, label:'User research findings shared', marker:'Research data' },
  { t:12, topic:'User Research', weight:3, label:'Surprising user behavior data' },
  { t:14, topic:'User Research', weight:3, label:'Team realizes assumptions wrong' },
  { t:15, topic:'Architecture', weight:1, label:'Architecture now questioned' },
  { t:17, topic:'User Research', weight:2, label:'New user journey mapping' },
  { t:19, topic:'Deployment',    weight:2, label:'Deployment needs to change' },
  { t:21, topic:'User Research', weight:2, label:'User-centered redesign' },
  { t:23, topic:'Testing',      weight:2, label:'Testing must cover new flows' },
  { t:25, topic:'Support',      weight:1, label:'Support implications discussed' },
  { t:27, topic:'User Research', weight:2, label:'Closing: user research drives roadmap' },
]);

// --- Pulse Scenario 3: The Balanced Sprint ---
const balancedTopics = makeTopics(['Planning', 'Design', 'Development', 'QA', 'Retrospective']);
const balancedEvents = makePulseEvents([
  { t:1,  topic:'Planning',      weight:2, label:'Sprint goals reviewed' },
  { t:3,  topic:'Planning',      weight:2, label:'Capacity planning' },
  { t:5,  topic:'Design',        weight:2, label:'Design mockups presented' },
  { t:7,  topic:'Development',   weight:2, label:'Technical approach discussed' },
  { t:9,  topic:'Design',        weight:2, label:'Design feedback incorporated' },
  { t:11, topic:'Development',   weight:3, label:'Core implementation plan', marker:'Key decision' },
  { t:13, topic:'QA',            weight:2, label:'Testing strategy aligned' },
  { t:15, topic:'Development',   weight:2, label:'Code review process' },
  { t:17, topic:'QA',            weight:2, label:'Automated testing coverage' },
  { t:19, topic:'Retrospective', weight:2, label:'Process improvements noted' },
  { t:21, topic:'Planning',      weight:1, label:'Next sprint preview' },
  { t:23, topic:'Retrospective', weight:2, label:'Team health check' },
  { t:25, topic:'Planning',      weight:2, label:'Action items assigned' },
]);

export const pulseScenarios: Scenario[] = [
  {
    id: 'pulse-runaway-train',
    title: 'The Runaway Train',
    description: 'Strategy dominates 80% of airtime. Timeline, budget, and hiring get brief mentions that are immediately overridden. The streamgraph reveals a monolithic shape — one topic consuming all oxygen.',
    insight: 'A single topic occupying 80%+ of meeting time often signals that the meeting lacks a clear agenda or that one voice is setting the direction unchallenged.',
    metaphor: 'pulse',
    participants: [],
    events: runawayEvents,
    topics: runawayTopics,
  },
  {
    id: 'pulse-the-pivot',
    title: 'The Pivot',
    description: 'Architecture leads for the first third. Then user research data arrives and the stream shifts dramatically. The old dominant topic thins to a trickle while the new one swells. The visualization captures the moment everything changed.',
    insight: 'The pivot point is clearly visible: one data point from user research reshapes the entire conversation. Watch how the stream crosses over — that\'s collective reframing in real time.',
    metaphor: 'pulse',
    participants: [],
    events: pivotEvents,
    topics: pivotTopics,
  },
  {
    id: 'pulse-balanced-sprint',
    title: 'The Balanced Sprint',
    description: 'Five topics get proportional attention. The streamgraph shows an even, braided pattern — no single stream drowns the others. Topics flow in and out naturally, each getting its due.',
    insight: 'Healthy meetings show topic diversity. No single stream should dominate unless the meeting is explicitly single-topic. The even distribution here reflects structured facilitation.',
    metaphor: 'pulse',
    participants: [],
    events: balancedEvents,
    topics: balancedTopics,
  },
];

// ============================================================
// FRACTURE MAP SCENARIOS
// ============================================================

function makeConcepts(labels: string[]): Concept[] {
  const cols = 3;
  return labels.map((label, i) => ({
    id: `concept-${i}`,
    label,
    x: 150 + (i % cols) * 200,
    y: 100 + Math.floor(i / cols) * 150,
    state: 'unified' as const,
    fragments: [],
    bridges: [],
    mentions: 0,
  }));
}

function makeFractureEvents(
  raw: Array<{ t: number; type: FractureEvent['type']; concept: string; label: string;
    meaning?: string; fragments?: string[]; bridgeConcepts?: string[];
    mergeTarget?: string; mergeSources?: string[] }>
): FractureEvent[] {
  return raw.map((ev, i) => ({
    id: `fracture-${i}`,
    t: ev.t,
    speaker: 'facilitator',
    timestamp: Date.now(),
    kind: 'fracture' as const,
    type: ev.type,
    concept: ev.concept,
    label: ev.label,
    meaning: ev.meaning,
    fragments: ev.fragments,
    bridgeConcepts: ev.bridgeConcepts,
    mergeTarget: ev.mergeTarget,
    mergeSources: ev.mergeSources,
  }));
}

// --- Fracture Scenario 1: The Definition Gap ---
const defGapConcepts = makeConcepts(['Platform', 'Scale', 'MVP', 'Integration', 'User']);
const defGapEvents = makeFractureEvents([
  { t:1,  type:'use',      concept:'Platform',    label:'CEO says "platform" — means ecosystem' },
  { t:2,  type:'use',      concept:'Platform',    label:'CTO says "platform" — means infrastructure', meaning:'infrastructure layer' },
  { t:3,  type:'fracture', concept:'Platform',    label:'Two meanings of "platform" collide', fragments:['Ecosystem','Infrastructure'] },
  { t:5,  type:'use',      concept:'Scale',       label:'VP says "scale" — means revenue growth' },
  { t:6,  type:'use',      concept:'Scale',       label:'Eng lead says "scale" — means server capacity', meaning:'server capacity' },
  { t:7,  type:'fracture', concept:'Scale',       label:'"Scale" splits into two meanings', fragments:['Revenue Growth','Server Capacity'] },
  { t:9,  type:'use',      concept:'MVP',         label:'PM defines MVP scope' },
  { t:10, type:'use',      concept:'MVP',         label:'Designer has different MVP vision', meaning:'design-complete' },
  { t:11, type:'fracture', concept:'MVP',         label:'MVP means different things to PM and Design', fragments:['Minimal Scope','Design-Complete'] },
  { t:13, type:'use',      concept:'Integration', label:'Integration discussed — API focus' },
  { t:15, type:'use',      concept:'User',        label:'User mentioned — means end user' },
  { t:17, type:'use',      concept:'User',        label:'"User" now means internal user', meaning:'internal team member' },
  { t:18, type:'fracture', concept:'User',        label:'"User" fractures: end-user vs internal', fragments:['End User','Internal User'] },
]);

// --- Fracture Scenario 2: The Bridge Builder ---
const bridgeConcepts = makeConcepts(['Quality', 'Speed', 'Scope', 'Risk', 'Value']);
const bridgeEvents = makeFractureEvents([
  { t:1,  type:'use',      concept:'Quality',  label:'Quality as "zero bugs"' },
  { t:2,  type:'use',      concept:'Quality',  label:'Quality as "user satisfaction"', meaning:'satisfaction' },
  { t:3,  type:'fracture', concept:'Quality',  label:'"Quality" fractures', fragments:['Zero Bugs','User Satisfaction'] },
  { t:5,  type:'use',      concept:'Speed',    label:'Speed as "time to market"' },
  { t:6,  type:'use',      concept:'Speed',    label:'Speed as "runtime performance"', meaning:'perf' },
  { t:7,  type:'fracture', concept:'Speed',    label:'"Speed" splits', fragments:['Time to Market','Runtime Perf'] },
  { t:9,  type:'bridge',   concept:'Quality',  label:'Bridge: quality connects both meanings', bridgeConcepts:['Speed'] },
  { t:11, type:'use',      concept:'Scope',    label:'Scope discussed' },
  { t:13, type:'use',      concept:'Risk',     label:'Risk assessment' },
  { t:15, type:'bridge',   concept:'Speed',    label:'Speed meanings bridged through metrics', bridgeConcepts:['Quality'] },
  { t:17, type:'merge',    concept:'Quality',  label:'Quality meanings merge into shared definition', mergeTarget:'Measured Quality', mergeSources:['Zero Bugs','User Satisfaction'] },
  { t:19, type:'use',      concept:'Value',    label:'Value framework proposed' },
  { t:21, type:'merge',    concept:'Speed',    label:'Speed resolves to "efficiency"', mergeTarget:'Efficiency', mergeSources:['Time to Market','Runtime Perf'] },
  { t:23, type:'resolve',  concept:'Quality',  label:'Quality fully resolved — shared understanding' },
]);

// --- Fracture Scenario 3: The Concept Graveyard ---
const graveyardConcepts = makeConcepts(['Innovation', 'Culture', 'Growth', 'Alignment', 'Impact']);
const graveyardEvents = makeFractureEvents([
  { t:1,  type:'use',       concept:'Innovation', label:'"Innovation" mentioned casually' },
  { t:2,  type:'use',       concept:'Innovation', label:'"Innovation" used differently', meaning:'process change' },
  { t:3,  type:'fracture',  concept:'Innovation', label:'"Innovation" fractures immediately', fragments:['Tech Innovation','Process Change'] },
  { t:5,  type:'use',       concept:'Culture',    label:'"Culture" raised' },
  { t:6,  type:'use',       concept:'Culture',    label:'"Culture" means something else here', meaning:'team norms' },
  { t:7,  type:'fracture',  concept:'Culture',    label:'"Culture" fractures', fragments:['Company Culture','Team Norms'] },
  { t:9,  type:'use',       concept:'Growth',     label:'"Growth" — revenue angle' },
  { t:10, type:'use',       concept:'Growth',     label:'"Growth" — personal development', meaning:'learning' },
  { t:11, type:'fracture',  concept:'Growth',     label:'"Growth" fractures', fragments:['Revenue Growth','Personal Dev'] },
  { t:13, type:'use',       concept:'Alignment',  label:'"Alignment" mentioned' },
  { t:14, type:'use',       concept:'Alignment',  label:'"Alignment" different meaning', meaning:'strategy fit' },
  { t:15, type:'fracture',  concept:'Alignment',  label:'"Alignment" fractures too', fragments:['Team Alignment','Strategy Fit'] },
  { t:17, type:'use',       concept:'Impact',     label:'"Impact" discussed' },
  { t:18, type:'use',       concept:'Impact',     label:'"Impact" different context', meaning:'social impact' },
  { t:19, type:'fracture',  concept:'Impact',     label:'"Impact" fractures', fragments:['Business Impact','Social Impact'] },
]);

export const fractureScenarios: Scenario[] = [
  {
    id: 'fracture-definition-gap',
    title: 'The Definition Gap',
    description: 'Five key concepts enter the meeting. By minute 18, four have fractured — each person uses the same word but means something different. Platform, Scale, MVP, and User all crack under scrutiny. Nobody notices.',
    insight: 'When the same word means different things to different people, decisions feel agreed-upon but aren\'t. The fracture map reveals hidden disagreement masquerading as consensus.',
    metaphor: 'fracture',
    participants: [],
    events: defGapEvents,
    concepts: defGapConcepts,
  },
  {
    id: 'fracture-bridge-builder',
    title: 'The Bridge Builder',
    description: 'Quality and Speed fracture early. Then someone builds explicit bridges between the fragments, proposing shared metrics. Fractured concepts merge back into unified definitions. This is what productive concept repair looks like.',
    insight: 'Bridges are the antidote to fractures. When someone explicitly connects two meanings — "when I say quality, I mean both of these things" — the concept begins to heal.',
    metaphor: 'fracture',
    participants: [],
    events: bridgeEvents,
    concepts: bridgeConcepts,
  },
  {
    id: 'fracture-concept-graveyard',
    title: 'The Concept Graveyard',
    description: 'Every abstract concept introduced in this meeting fractures within 2 minutes. Innovation, Culture, Growth, Alignment, Impact — all crack and nobody repairs them. The meeting ends with five fractured concepts and zero shared definitions.',
    insight: 'When every concept fractures and none are repaired, the meeting produces the illusion of discussion without any actual shared understanding. This is the most common failure mode.',
    metaphor: 'fracture',
    participants: [],
    events: graveyardEvents,
    concepts: graveyardConcepts,
  },
];

// ============================================================
// COMBINED SCENARIOS (all 3 metaphors, same meeting)
// ============================================================

const combinedParticipants: Participant[] = [
  { id: 'A', name: 'Alex',  color: riverPalette.participants[0], discipline: 'product' },
  { id: 'B', name: 'Blake', color: riverPalette.participants[1], discipline: 'engineering' },
  { id: 'C', name: 'Casey', color: riverPalette.participants[2], discipline: 'design' },
  { id: 'D', name: 'Dana',  color: riverPalette.participants[3], discipline: 'product' },
  { id: 'E', name: 'Ellis', color: riverPalette.participants[4], discipline: 'engineering' },
  { id: 'F', name: 'Finley', color: riverPalette.participants[5], discipline: 'design' },
];

const combinedTopics1 = makeTopics(['Roadmap', 'Tech Debt', 'Hiring', 'Metrics', 'Customer Feedback']);
const combinedConcepts1 = makeConcepts(['Velocity', 'Quality', 'Scale', 'MVP']);

// --- Combined 1: The Quarterly Review ---
// A meeting that looks productive on the surface but has hidden dynamics
const combinedEvents1: MeetingEvent[] = [
  // River: participation flow
  ...makeRiverEvents([
    { t:1,  s:'A', type:'new',      label:'Opens: Q3 results review' },
    { t:2,  s:'B', type:'build',    target:0, label:'Adds revenue context' },
    { t:3,  s:'C', type:'new',      label:'Customer satisfaction data' },
    { t:4,  s:'A', type:'new',      label:'Pivots to roadmap priorities' },
    { t:5,  s:'D', type:'build',    target:2, label:'Connects to churn metrics' },
    { t:7,  s:'A', type:'new',      label:'Pushes hiring plan' },
    { t:8,  s:'B', type:'build',    target:6, label:'Supports hiring push' },
    { t:9,  s:'E', type:'new',      label:'Raises tech debt concern' },
    { t:10, s:'A', type:'redirect', label:'Back to roadmap focus' },
    { t:12, s:'F', type:'new',      label:'Questions metric definitions' },
    { t:13, s:'A', type:'new',      label:'Dismisses, moves to timeline' },
    { t:14, s:'C', type:'build',    target:4, label:'Customer data supports Dana' },
    { t:15, s:'B', type:'new',      label:'Proposes hiring timeline' },
    { t:17, s:'D', type:'build',    target:11, label:'Agrees metrics need clarity' },
    { t:18, s:'A', type:'new',      label:'Wraps with action items' },
  ]),
  // Pulse: topic allocation shows roadmap dominating
  ...makePulseEvents([
    { t:1,  topic:'Metrics',           weight:2, label:'Q3 results presented' },
    { t:2,  topic:'Metrics',           weight:2, label:'Revenue deep dive' },
    { t:3,  topic:'Customer Feedback', weight:2, label:'CSAT scores shared' },
    { t:4,  topic:'Roadmap',           weight:3, label:'Roadmap priorities begin', marker:'Roadmap takeover' },
    { t:5,  topic:'Customer Feedback', weight:1, label:'Quick churn mention' },
    { t:7,  topic:'Hiring',            weight:2, label:'Hiring plan pushed' },
    { t:8,  topic:'Hiring',            weight:2, label:'Hiring support' },
    { t:9,  topic:'Tech Debt',         weight:2, label:'Tech debt raised' },
    { t:10, topic:'Roadmap',           weight:3, label:'Roadmap redirect' },
    { t:12, topic:'Metrics',           weight:1, label:'Metric definition questioned' },
    { t:13, topic:'Roadmap',           weight:3, label:'Timeline discussion' },
    { t:15, topic:'Hiring',            weight:2, label:'Hiring timeline' },
    { t:17, topic:'Metrics',           weight:1, label:'Metrics clarity needed' },
    { t:18, topic:'Roadmap',           weight:2, label:'Action items (roadmap-focused)' },
  ]),
  // Fracture: key concepts diverge
  ...makeFractureEvents([
    { t:1,  type:'use',      concept:'Velocity',  label:'Alex mentions "velocity" — means feature output' },
    { t:5,  type:'use',      concept:'Velocity',  label:'Ellis says "velocity" — means sprint points', meaning:'sprint velocity' },
    { t:6,  type:'fracture', concept:'Velocity',  label:'"Velocity" fractures: features vs points', fragments:['Feature Output','Sprint Points'] },
    { t:3,  type:'use',      concept:'Quality',   label:'Casey uses "quality" — means user experience' },
    { t:9,  type:'use',      concept:'Quality',   label:'Ellis says "quality" — means code quality', meaning:'code health' },
    { t:10, type:'fracture', concept:'Quality',   label:'"Quality" splits: UX vs code', fragments:['User Experience','Code Health'] },
    { t:7,  type:'use',      concept:'Scale',     label:'Alex talks about "scale" — means team size' },
    { t:12, type:'use',      concept:'Scale',     label:'Finley questions "scale" — means system scale', meaning:'infrastructure' },
    { t:13, type:'fracture', concept:'Scale',     label:'"Scale" fractures: team vs system', fragments:['Team Size','System Scale'] },
    { t:14, type:'use',      concept:'MVP',       label:'MVP discussed but not defined' },
  ]),
];

// --- Combined 2: The Breakthrough Meeting ---
// Meeting that starts fragmented but converges through good facilitation
const combinedTopics2 = makeTopics(['Problem Definition', 'Solutions', 'Constraints', 'Action Items', 'Risk']);
const combinedConcepts2 = makeConcepts(['Success', 'Timeline', 'Ownership']);

const combinedEvents2: MeetingEvent[] = [
  // River: starts dominated, then redistributes
  ...makeRiverEvents([
    { t:1,  s:'A', type:'new',      label:'Opens problem statement' },
    { t:2,  s:'A', type:'new',      label:'Proposes solution immediately' },
    { t:3,  s:'B', type:'build',    target:1, label:'Agrees quickly' },
    { t:4,  s:'D', type:'redirect', label:'Wait — asks who\'s affected' },
    { t:5,  s:'E', type:'build',    target:3, label:'Adds affected team data' },
    { t:6,  s:'F', type:'build',    target:3, label:'Connects to user impact' },
    { t:7,  s:'C', type:'build',    target:4, label:'Reframes problem scope' },
    { t:8,  s:'D', type:'new',      label:'Proposes alternative approach' },
    { t:9,  s:'E', type:'build',    target:7, label:'Adds constraint data' },
    { t:10, s:'F', type:'build',    target:7, label:'Maps dependencies' },
    { t:11, s:'A', type:'build',    target:7, label:'Accepts reframe' },
    { t:12, s:'B', type:'build',    target:8, label:'Refines approach' },
    { t:13, s:'C', type:'new',      label:'Proposes phased rollout' },
    { t:14, s:'D', type:'build',    target:12, label:'Adds success criteria' },
    { t:15, s:'E', type:'build',    target:12, label:'Volunteers to lead phase 1' },
    { t:16, s:'F', type:'build',    target:12, label:'Defines review checkpoints' },
  ]),
  // Pulse: starts single-topic, then balances
  ...makePulseEvents([
    { t:1,  topic:'Problem Definition', weight:3, label:'Problem presented' },
    { t:2,  topic:'Solutions',          weight:2, label:'Premature solution' },
    { t:3,  topic:'Solutions',          weight:1, label:'Quick agreement' },
    { t:4,  topic:'Problem Definition', weight:3, label:'Redirect to problem', marker:'Key redirect' },
    { t:5,  topic:'Problem Definition', weight:2, label:'Affected teams identified' },
    { t:6,  topic:'Problem Definition', weight:2, label:'User impact mapped' },
    { t:7,  topic:'Constraints',        weight:2, label:'Constraints surface' },
    { t:8,  topic:'Solutions',          weight:2, label:'New solution proposed' },
    { t:9,  topic:'Constraints',        weight:2, label:'Resource constraints' },
    { t:10, topic:'Risk',               weight:2, label:'Dependencies mapped' },
    { t:11, topic:'Solutions',          weight:2, label:'Solution refined' },
    { t:12, topic:'Solutions',          weight:2, label:'Approach finalized' },
    { t:13, topic:'Action Items',       weight:3, label:'Phased plan created', marker:'Convergence' },
    { t:14, topic:'Action Items',       weight:2, label:'Success criteria set' },
    { t:15, topic:'Action Items',       weight:2, label:'Ownership assigned' },
    { t:16, topic:'Action Items',       weight:2, label:'Review checkpoints defined' },
  ]),
  // Fracture: concepts fracture but get repaired
  ...makeFractureEvents([
    { t:1,  type:'use',      concept:'Success',   label:'"Success" introduced — means shipping feature' },
    { t:4,  type:'use',      concept:'Success',   label:'"Success" reframed — means user adoption', meaning:'user adoption' },
    { t:5,  type:'fracture', concept:'Success',   label:'"Success" fractures: shipping vs adoption', fragments:['Ship It','User Adoption'] },
    { t:8,  type:'bridge',   concept:'Success',   label:'Bridge: success = ship AND measure adoption', bridgeConcepts:['Timeline'] },
    { t:13, type:'merge',    concept:'Success',   label:'"Success" merges: phased delivery with metrics', mergeTarget:'Measured Delivery', mergeSources:['Ship It','User Adoption'] },
    { t:2,  type:'use',      concept:'Timeline',  label:'"Timeline" — Alex means ASAP' },
    { t:7,  type:'use',      concept:'Timeline',  label:'"Timeline" — Casey means phased', meaning:'phased rollout' },
    { t:9,  type:'fracture', concept:'Timeline',  label:'"Timeline" fractures: ASAP vs phased', fragments:['ASAP','Phased'] },
    { t:12, type:'bridge',   concept:'Timeline',  label:'Bridge: phased with aggressive phase 1', bridgeConcepts:['Success'] },
    { t:14, type:'merge',    concept:'Timeline',  label:'"Timeline" resolves to phased plan', mergeTarget:'Phased Plan', mergeSources:['ASAP','Phased'] },
    { t:3,  type:'use',      concept:'Ownership', label:'"Ownership" mentioned — unclear who owns what' },
    { t:15, type:'use',      concept:'Ownership', label:'Ownership clarified — Ellis volunteers' },
    { t:16, type:'resolve',  concept:'Ownership', label:'"Ownership" resolved — clear assignments' },
  ]),
];

export const combinedScenarios: Scenario[] = [
  {
    id: 'combined-quarterly-review',
    title: 'The Quarterly Review',
    description: 'Same meeting, three lenses. The River shows Alex and Blake dominating while four voices go unheard. The Pulse reveals roadmap consuming 60% of airtime. The Fracture Map exposes three key concepts — Velocity, Quality, Scale — that mean different things to different people. The meeting ends with apparent consensus but hidden divergence.',
    insight: 'Switch between tabs to see how the same conversation looks through each lens. What appears as productive discussion in one view reveals dysfunction in another.',
    metaphor: 'combined',
    participants: combinedParticipants,
    events: combinedEvents1,
    topics: combinedTopics1,
    concepts: combinedConcepts1,
  },
  {
    id: 'combined-breakthrough',
    title: 'The Breakthrough',
    description: 'A meeting that self-corrects. The River starts with Alex dominating, then Dana\'s redirect distributes influence. The Pulse shifts from single-topic to balanced coverage. The Fracture Map shows concepts fracturing then healing through explicit bridging. This is what good facilitation looks like in data.',
    insight: 'Watch the meeting transform across all three lenses. The redirect at minute 4 is visible everywhere: River shows influence shifting, Pulse shows topic diversifying, Fracture shows concepts beginning to repair.',
    metaphor: 'combined',
    participants: combinedParticipants,
    events: combinedEvents2,
    topics: combinedTopics2,
    concepts: combinedConcepts2,
  },
];

export const allScenarios: Scenario[] = [
  ...riverScenarios,
  ...pulseScenarios,
  ...fractureScenarios,
  ...combinedScenarios,
];
