# MeetingFlow: Real-Time Meeting Narrative Visualizer

## Claude Code Build Prompt

You are building a prototype called **MeetingFlow**, a real-time meeting narrative visualizer. The goal is to make meeting dynamics (participation imbalance, topic drift, concept divergence) visible while the meeting is happening so a facilitator can intervene before patterns calcify.

This is a prototype to validate three visual metaphors. Build them in phases. Each phase should be fully functional and testable before moving to the next.

---

## Tech Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** for layout and UI chrome
- **D3.js v7** for all visualizations (import as dependency, render inside React refs. Do NOT let React manage the SVG internals. React owns the container, D3 owns the drawing.)
- **Framer Motion** for UI transitions (panels, modals, tab switches). Not for the D3 visualizations themselves.
- **Zustand** for state management (single store, sliced by feature)
- **No backend.** All data is local. Meeting events are either entered manually through the UI or loaded from scenario presets.
- Deploy target: **Vercel**

---

## Architecture

```
src/
├── app/
│   ├── App.tsx                    # Layout shell, tab routing
│   └── main.tsx                   # Entry point
│
├── store/
│   ├── meetingStore.ts            # Zustand store: events, participants, time, mode
│   └── types.ts                   # All shared TypeScript types
│
├── components/
│   ├── layout/
│   │   ├── Header.tsx             # App title, meeting timer, mode toggle
│   │   ├── TabBar.tsx             # Switch between River Delta, Pulse, Fracture Map
│   │   └── Sidebar.tsx            # Collapsible right panel (feed + stats)
│   │
│   ├── shared/
│   │   ├── ParticipantBadge.tsx   # Colored dot + name, reused everywhere
│   │   ├── PlaybackControls.tsx   # Play/pause/speed for scenario replay
│   │   ├── ModeToggle.tsx         # Manual vs. Automated switch
│   │   ├── ScenarioSelector.tsx   # Dropdown/buttons for preset scenarios
│   │   └── InsightCallout.tsx     # Styled callout box for post-scenario insights
│   │
│   ├── input/
│   │   ├── FacilitatorPanel.tsx   # Manual mode: annotation input UI
│   │   ├── ParticipantPicker.tsx  # Select who is speaking
│   │   ├── TopicTagger.tsx        # Tag or create topics
│   │   └── AnnotationButton.tsx   # Configurable action button (new/build/redirect/etc.)
│   │
│   ├── river-delta/
│   │   ├── RiverDeltaViz.tsx      # D3 river delta renderer
│   │   ├── RiverDeltaSidebar.tsx  # Volume vs. influence bars
│   │   └── RiverDeltaFeed.tsx     # Event feed (annotations or transcript)
│   │
│   ├── pulse/
│   │   ├── PulseViz.tsx           # D3 streamgraph renderer
│   │   ├── PulseLegend.tsx        # Topic color legend
│   │   └── PulseFeed.tsx          # Topic-tagged event feed
│   │
│   └── fracture/
│       ├── FractureMapViz.tsx     # D3 concept node renderer
│       ├── AlignmentMeter.tsx     # Shared understanding gauge
│       └── FractureFeed.tsx       # Divergence/bridge/resolve feed
│
├── engine/
│   ├── influence.ts               # Compute influence scores from event graph
│   ├── topics.ts                  # Topic weight calculation, stream data builder
│   ├── concepts.ts                # Concept state machine (unified/fractured/bridged/resolved)
│   ├── scenarios.ts               # All preset scenario data (12 scenarios total)
│   └── time.ts                    # Meeting timer, playback controller
│
├── viz/
│   ├── palettes.ts                # Three palettes (one per metaphor)
│   ├── d3-river.ts                # D3 drawing functions for River Delta
│   ├── d3-stream.ts               # D3 drawing functions for Pulse streamgraph
│   ├── d3-fracture.ts             # D3 drawing functions for Fracture Map
│   └── d3-shared.ts               # Tooltip, annotation, responsive viewBox utilities
│
└── styles/
    └── index.css                  # Tailwind directives + minimal custom properties
```

---

## Shared Data Model

This is the core. All three visualizations consume the same event stream. The event types differ per metaphor, but they share a common base.

```typescript
// store/types.ts

export interface Participant {
  id: string;           // 'A', 'B', etc. or 'eng', 'pm', etc.
  name: string;
  color: string;        // Hex
  role?: string;        // 'Engineering', 'Product', etc. (used in Fracture Map)
}

export interface BaseEvent {
  id: string;           // uuid
  t: number;            // Meeting minute (integer)
  speaker: string;      // Participant id
  timestamp: number;    // Real timestamp for live mode
}

// ─── River Delta Events ───
export type RiverEventType = 'new' | 'build' | 'redirect';

export interface RiverEvent extends BaseEvent {
  kind: 'river';
  type: RiverEventType;
  label: string;              // Facilitator annotation or transcript snippet
  target?: string;            // Event id being built on / redirected from
}

// ─── Pulse Events ───
export interface PulseEvent extends BaseEvent {
  kind: 'pulse';
  topic: string;              // Topic name
  weight: 1 | 2 | 3;         // Attention intensity
  label: string;              // Annotation or transcript
  marker?: string;            // Optional callout text for key moments
}

// ─── Fracture Map Events ───
export type FractureEventType = 'use' | 'fracture' | 'bridge' | 'merge' | 'resolve';

export interface FractureEvent extends BaseEvent {
  kind: 'fracture';
  type: FractureEventType;
  concept: string;            // Concept id being affected
  label: string;
  meaning?: string;           // What this speaker means by the concept
  fragments?: string[];       // Participant ids (for fracture events)
  bridgeConcepts?: string[];  // Concept ids being bridged
  mergeTarget?: string;       // Concept id absorbing others
  mergeSources?: string[];    // Concept ids being absorbed
}

export type MeetingEvent = RiverEvent | PulseEvent | FractureEvent;

// ─── Concept (Fracture Map) ───
export type ConceptState = 'unified' | 'fractured' | 'bridged' | 'merged' | 'absorbed' | 'resolved';

export interface Concept {
  id: string;
  label: string;
  x: number;
  y: number;
  state: ConceptState;
  fragments: string[];       // Participant ids in fracture
  bridges: string[][];       // Connected concept id groups
  mentions: number;
}

// ─── Topic (Pulse) ───
export interface Topic {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
}

// ─── Input Mode ───
export type InputMode = 'manual' | 'automated';

// ─── Scenario ───
export interface Scenario {
  id: string;
  title: string;
  description: string;
  insight: string;           // Revealed after full playback
  participants: Participant[];
  events: MeetingEvent[];
  topics?: Topic[];          // For Pulse
  concepts?: Concept[];      // For Fracture Map
}
```

---

## Phase 1: River Delta (Week 1, Days 1-3)

### What it does
Visualizes participation influence in real-time. Each participant is a horizontal swim lane. Contributions appear as nodes on a timeline. Connections (builds, redirects) show as curved links between nodes. Orphaned contributions (nobody builds on them) grey out. A sidebar shows volume vs. influence for each participant.

### Visual spec
Reference the working simulator: the River Delta HTML file uses a horizontal timeline with swim lanes per participant, curved Bezier links for builds/redirects, node sizing based on reference count, grey fill for orphaned nodes, and glow rings for highly-referenced contributions. Reproduce this visual language in D3 within React.

### Color palette (editorial/midnight hybrid)
```typescript
const riverPalette = {
  bg: '#1a1a2e',
  surface: '#16213e',
  text: '#eaeaea',
  muted: '#555',
  accent: '#e94560',
  highlight: '#ffa657',
  participants: ['#e94560','#f5a623','#0f9b8e','#a78bfa','#34d399','#ff6b6b','#4ecdc4','#ffe66d']
};
```

### Facilitator input panel (Manual mode)
The input panel sits below the visualization. It contains:
1. **Participant picker**: Row of colored buttons, one per participant. Tap to select who is speaking.
2. **Three action buttons**:
   - "New Point" (circle icon) — logs a new contribution
   - "Builds On" (arrow icon) — logs a build. After tapping, the viz highlights recent nodes so the facilitator can tap which node is being built on.
   - "Redirects" (loop icon) — logs a redirect, same target-selection behavior
3. **Optional text field**: Quick annotation (facilitator can skip this for speed)
4. The panel should be designed for tap-speed. A facilitator should be able to log: select speaker, tap action, (optionally tap target), done. Under 3 seconds per annotation.

### Automated mode
Same visualization, but the feed panel on the right shows simulated transcript fragments instead of facilitator annotations. In automated mode, the facilitator panel hides and events come from the scenario preset or a simulated auto-feed. The toggle between modes should be instant with no data loss.

### Scenarios to include (4 total)
Port all four scenarios from the River Delta simulator HTML file. The data is already defined there. Convert the event arrays to the typed format above.

1. **The Usual Suspects** — Three voices dominate, five are silent. High volume, low influence. Orphaned nodes everywhere.
2. **The Quiet Redirect** — One silent participant makes a single contribution that becomes the main channel. Volume and influence diverge dramatically.
3. **The Echo Chamber** — Three participants build exclusively on each other. Five others' contributions go orphaned. Two parallel rivers.
4. **The Healthy Meeting** — Builds cross participant boundaries. Dense mesh of connections. No single dominant voice.

### Engine: influence.ts
```typescript
// Given an array of RiverEvents up to index N, compute:
// - volume: Record<participantId, number> (count of events)
// - influence: Record<participantId, number> (count of times others built on their events)
// - orphaned: Set<eventId> (events with type 'new' that nobody has built on)
// - referenceCount: Record<eventId, number> (how many builds/redirects target each event)
```

### What "done" looks like
- All four scenarios load and replay with play/pause/speed controls
- Manual mode: facilitator can add events that appear in real-time on the viz
- Automated mode: feed panel switches to transcript view
- Sidebar shows volume vs. influence bars that update live
- Hover any node to see speaker, annotation, orphan status, and what it connects to
- Switching scenarios resets state cleanly

---

## Phase 2: Ambient Awareness Pulse (Week 1, Days 4-5)

### What it does
A streamgraph showing topic allocation over meeting time. Topics are colored streams that widen with attention and narrow when the group moves on. Decision points show as pinch moments where streams converge. The shape of the streamgraph tells the meeting's story at a glance.

### Visual spec
Reference the Pulse simulator HTML file. Uses `d3.stack()` with `d3.stackOffsetWiggle` and `d3.curveBasis` area curves. Time on x-axis, topic streams as colored bands. Vertical marker lines with labels for key moments (hijacks, budget resurfaces, decisions). The streamgraph should feel organic, not rigid.

### Color palette (midnight)
```typescript
const pulsePalette = {
  bg: '#0d1117',
  surface: '#161b22',
  text: '#e6edf3',
  muted: '#8b949e',
  accent: '#f78166',
  highlight: '#ffa657',
  topics: ['#f78166','#ffa657','#79c0ff','#56d364','#d2a8ff','#ff7b72','#a5d6ff']
};
```

### Facilitator input panel (Manual mode)
1. **Topic selector**: Row of colored pills showing active topics. Tap to select. A "+" button to create new topics on the fly.
2. **Weight selector**: Three size buttons (low/medium/high attention). Default to medium.
3. **Marker toggle**: Checkbox or toggle for "this is a key moment" — adds a vertical marker line with annotation text.
4. **Optional annotation field**: Short text describing what's happening.

Target: one annotation every 2-3 minutes. ~15-20 per meeting.

### Engine: topics.ts
```typescript
// Given an array of PulseEvents up to index N, produce stream data:
// - For each minute in the meeting, compute topic weight using a gaussian spread
//   (each event's weight bleeds ±2.5 minutes with exponential decay)
// - Return an array of { t: minute, [topicName]: weight } objects
//   ready for d3.stack()
//
// Also compute:
// - topicShare: Record<topicId, percentage> (share of total attention)
// - topicDuration: Record<topicId, { firstMention: number, lastMention: number }>
// - driftScore: number (how far current topic is from opening topic, 0-1)
```

### Scenarios to include (4 total)
Port from the Pulse simulator HTML:

1. **The Slow Drift** — Q3 opens strong, imperceptibly migrates to competitor analysis. Original agenda item never resolved.
2. **The 15-Minute Loop** — Budget surfaces, gets tabled, resurfaces, gets tabled, resurfaces. Visible pulse pattern.
3. **Decision Funnel** — Three parallel topics converge to a single decision point. Streams merge visually.
4. **The Hijack** — Clear agenda gets derailed by one participant's tangent. Original topic starves.

### What "done" looks like
- Four scenarios with replay controls
- Manual mode: topic tagging + weight + optional markers, viz updates live
- Streamgraph is smooth, organic, readable at a glance
- Marker lines appear for key moments with labels
- Legend updates to show only active topics
- Feed panel shows topic-tagged annotations (manual) or transcript snippets (automated)
- Hover a stream to see topic name and current weight

---

## Phase 3: Fracture Map (Week 2, Days 1-3)

### What it does
Visualizes concept divergence. Concepts start as unified nodes. When participants use the same term with different meanings, the node fractures into colored fragments (one per participant interpretation) that drift apart. Bridges connect different terms that mean the same thing. A shared understanding meter shows overall alignment.

### Visual spec
Reference the Fracture Map simulator HTML. Unified nodes are dark circles sized by mention count. Fractured nodes explode into a ring of colored fragments around a dashed ghost center, with tension lines connecting fragments to center. Bridge lines are blue dashed connections between related concepts. Resolved nodes show a green checkmark. The layout is spatial, not timeline-based.

### Color palette (warmCanvas)
```typescript
const fracturePalette = {
  bg: '#faf7f2',
  surface: '#f0ebe1',
  text: '#2c2416',
  muted: '#8a7968',
  accent: '#c0392b',
  highlight: '#e67e22',
  converge: '#27ae60',
  bridge: '#2980b9',
  people: ['#c0392b','#e67e22','#27ae60','#2980b9','#8e44ad','#d35400']
};
```

### Facilitator input panel (Manual mode)
This is the most complex input panel. The facilitator needs to:
1. **Select a concept**: From a list of active concepts, or create a new one
2. **Select who is speaking**: Participant picker
3. **Choose an action**:
   - "Uses concept" — someone references a concept (optional: add their interpretation)
   - "Divergence" — flag that a concept now means different things to different people (select which participants have diverged)
   - "Bridge" — connect two concepts that overlap
   - "Resolved" — a divergence has been explicitly resolved
4. **Optional meaning field**: What does this speaker mean by this term?

This panel will be more complex than River Delta or Pulse. Consider a two-step flow: Step 1 selects concept + speaker, Step 2 selects action + details.

### Engine: concepts.ts
```typescript
// State machine for concept nodes:
//
// unified --[fracture]--> fractured
// fractured --[resolve]--> resolved
// unified --[bridge]--> bridged (visual connection, node stays unified)
// unified --[merge]--> merged (absorbs other concepts)
// concept --[absorbed]--> hidden (merged into another)
//
// Compute:
// - alignmentScore: 0-100 (percentage of concepts that are unified or resolved)
// - conceptStates: Record<conceptId, ConceptState + fragment details>
// - meaningMap: Record<conceptId, Record<participantId, string>> (what each person means)
```

### Scenarios to include (4 total)
Port from the Fracture Map simulator HTML:

1. **False Agreement** — "Platform" used 14 times, means 3 different things. Everyone nods. Nobody agrees.
2. **Terminology Bridge** — "Data contracts," "trust layer," "validation rules" are three terms for the same thing. Bridges connect them.
3. **Gradual Drift** — "MVP" starts unified, slowly fractures into 6 interpretations. Nobody argues, the meaning just drifts.
4. **Alignment Moment** — "Migration" fractures, facilitator catches it at minute 18, forces definition session, fragments heal.

### What "done" looks like
- Four scenarios with replay
- Manual mode: concept management + divergence flagging
- Fracture animation: unified node splits into ring of colored fragments
- Bridge visualization: dashed blue lines between related concepts
- Resolution animation: fragments pull back together with green checkmark
- Shared understanding meter updates in real-time
- Hover fragments to see each participant's interpretation
- Feed panel flags divergences (red), bridges (blue), resolutions (green)

---

## Phase 4: Integration + Polish (Week 2, Days 4-5)

### Unified shell
All three metaphors live in a tabbed interface. The meeting timer, participant list, and mode toggle are shared. Switching tabs preserves the event stream (events are tagged by kind so all three views can coexist on the same meeting).

### Combined facilitator panel
In the final integrated version, the facilitator panel adapts based on which tab is active:
- **River Delta tab**: Shows speaker picker + new/build/redirect buttons
- **Pulse tab**: Shows topic selector + weight + marker toggle
- **Fracture Map tab**: Shows concept selector + action chooser

The panel transition should be seamless. Consider a unified bottom panel that morphs based on context.

### Scenario cross-references
Create 2 "combined" scenarios that have events for all three metaphors simultaneously, so the user can switch tabs during replay and see the same meeting from three different angles. This is the most powerful demo.

### Polish checklist
- [ ] Smooth D3 transitions on all state changes (enter/update/exit)
- [ ] Responsive layout (works at 1024px+ width, no mobile needed for prototype)
- [ ] Keyboard shortcuts: Space for play/pause, 1/2/3 for tab switch, left/right arrow for step through events
- [ ] Export: Screenshot button that uses html2canvas to capture the current viz as PNG
- [ ] URL state: Tab and scenario selection encoded in URL hash for shareable links
- [ ] Loading states: Skeleton placeholders while D3 renders
- [ ] Empty states: Clear messaging when no events have been added yet

---

## Design System

### Typography
- **Display**: Fraunces (Google Fonts), 700 weight, for titles and concept labels
- **Body**: DM Sans (Google Fonts), 400/500/600 weights, for everything else
- Never use Inter, Roboto, Arial, or system fonts

### Spacing
- Use Tailwind's spacing scale. Base unit: 4px.
- Generous padding on all panels (16-24px)
- 8px gap between related elements, 16px between sections

### Dark themes for River Delta and Pulse, light theme for Fracture Map
Each metaphor has its own palette (defined above). The shell chrome (header, tabs, shared controls) should use a neutral dark that works with all three:
```typescript
const shellPalette = {
  bg: '#12121a',
  surface: '#1a1a28',
  border: '#2a2a3a',
  text: '#e0e0e0',
  muted: '#777',
  accent: '#e94560'
};
```

### Animation principles
- D3 transitions: 400-600ms, ease cubicOut
- UI transitions (Framer Motion): 200-300ms, spring with low damping
- No looping animations
- Stagger entrance animations (30ms delay per element)
- One "star moment" animation per scenario completion (the insight callout appearance)

---

## Implementation Notes

### D3 inside React pattern
```typescript
// Every viz component follows this pattern:
function RiverDeltaViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const events = useMeetingStore(s => s.visibleEvents);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    // D3 owns everything inside this SVG
    renderRiverDelta(svg, events, palette, dimensions);
  }, [events]);

  return <svg ref={svgRef} className="w-full" />;
}

// The actual D3 rendering lives in viz/d3-river.ts
// This separation keeps React components thin and D3 logic testable
```

### Zustand store structure
```typescript
interface MeetingStore {
  // Shared
  participants: Participant[];
  events: MeetingEvent[];
  visibleCount: number;        // For playback (0 to events.length)
  inputMode: InputMode;
  activeTab: 'river' | 'pulse' | 'fracture';
  playing: boolean;
  playSpeed: number;

  // Scenario
  activeScenario: string | null;
  loadScenario: (id: string) => void;

  // Playback
  play: () => void;
  pause: () => void;
  stepForward: () => void;
  stepBack: () => void;
  setSpeed: (speed: number) => void;
  reset: () => void;

  // Input
  addEvent: (event: MeetingEvent) => void;
  setInputMode: (mode: InputMode) => void;

  // Derived (computed in selectors, not stored)
  // visibleEvents: events.slice(0, visibleCount)
}
```

### Scenario data organization
Put all 12 scenarios (4 per metaphor) in `engine/scenarios.ts`. Export them as a flat array with a `metaphor` tag so the ScenarioSelector can filter by active tab. Also export 2 "combined" scenarios tagged for all three metaphors.

### Playback timer
Use `requestAnimationFrame` with a timestamp accumulator, not `setInterval`. This gives smoother playback and correct speed adjustment. The timer advances `visibleCount` based on elapsed time and `playSpeed` multiplier.

---

## What to Build First

Start with this exact sequence:

1. **Vite + React + TypeScript scaffold** with Tailwind, D3, Zustand, Framer Motion installed
2. **Type definitions** (store/types.ts) — get the data model right first
3. **Zustand store** with playback controls working
4. **Shell layout** — Header, TabBar, empty viz container, collapsible sidebar
5. **River Delta viz** — Port the D3 rendering from the simulator HTML into d3-river.ts
6. **River Delta scenarios** — Port all 4 scenario datasets
7. **Playback controls** — Play/pause/speed/step working with River Delta
8. **River Delta sidebar** — Volume vs. influence bars
9. **River Delta feed** — Annotation feed with manual/automated toggle
10. **Facilitator panel for River Delta** — Speaker picker + 3 action buttons + target selection
11. **Pulse viz** — Streamgraph in d3-stream.ts
12. **Pulse scenarios** — Port all 4
13. **Pulse facilitator panel** — Topic selector + weight + markers
14. **Fracture Map viz** — Concept nodes in d3-fracture.ts
15. **Fracture Map scenarios** — Port all 4
16. **Fracture Map facilitator panel** — Concept + action + meaning
17. **Combined scenarios** — 2 scenarios viewable from all 3 tabs
18. **Polish** — Transitions, keyboard shortcuts, export, URL state

Each numbered item should be a commit. Test after each one.

---

## Success Criteria

The prototype succeeds if:

1. **3-second gut check**: A first-time viewer can distinguish "healthy meeting" from "broken meeting" in under 3 seconds on any of the three visualizations, without reading labels.
2. **Facilitator speed**: In manual mode, logging an annotation takes under 3 seconds (speaker + action + optional target).
3. **Mode parity**: The same scenario looks meaningfully similar in manual and automated mode. The visual story doesn't depend on which input method was used.
4. **Tab switching**: Switching between the three metaphors during a combined scenario replay feels like looking at the same meeting through different lenses, not three separate tools.
5. **Replay clarity**: Playing back any scenario from start to finish tells a clear narrative arc. The viz builds suspense and has a "reveal" moment.
