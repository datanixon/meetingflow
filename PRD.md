# MeetingFlow — Product Requirements Document

## 1. Product Overview

**MeetingFlow** is a real-time meeting narrative visualizer that uses three D3.js-powered visual metaphors to reveal hidden meeting dynamics as they unfold. It makes visible what humans feel but can't articulate: participation imbalance, topic drift, and concept divergence.

The tool is designed for facilitators who need to intervene before problematic patterns calcify — and for teams who want to understand, after the fact, why a meeting felt productive or broken.

All state is local. No backend. No accounts. Open the app and go.

## 2. Problem Statement

Most meetings fail in ways that are invisible to participants:

- **Participation imbalance**: Two people talk for 80% of the time. Others disengage. Volume is mistaken for influence.
- **Topic drift**: The agenda item that matters gets 3 minutes. The tangent gets 30. Nobody notices until the meeting ends without a decision.
- **Concept divergence**: Everyone nods when someone says "MVP" — but each person means something different. The meeting ends with false consensus.

These failures are structural, not personal. They repeat across organizations because there is no feedback loop. MeetingFlow creates that feedback loop by turning meeting dynamics into real-time visual narratives.

## 3. Target Users

| User | Use Case |
|------|----------|
| **Meeting Facilitators** | Real-time visual feedback during meetings; fast annotation via tap-speed input panels |
| **Team Leads** | Post-meeting debrief and pattern recognition across recurring meetings |
| **Facilitator Trainers** | Pre-built scenarios that teach recognition of common meeting failure modes |
| **Meeting Architects** | Replay and validate whether meeting structures achieve their stated goals |

## 4. Core Features

### 4.1 Three Visual Metaphors

Each visualization reveals a different dimension of meeting health. They share the same underlying event stream but present fundamentally different views.

#### River Delta — Participation & Influence

**Purpose**: Exposes whether volume creates influence, or just noise.

- **X-axis**: Meeting time (minutes). **Y-axis**: Participant swim lanes.
- **Nodes**: Contributions (circles), sized by how many others build on them.
- **Links**: Curved Bezier connections between builds and redirects.
- **Orphaned nodes**: Contributions nobody picks up, visually greyed out.
- **Glow effect**: Highly-referenced contributions get a glow ring.

**Key analytics (sidebar)**:
- Volume vs. Influence comparison bars per participant
- Volume = how much someone talked; Influence = how much others built on their contributions

**Engine computations** (`src/engine/influence.ts`):
- `volume`: Count of events per participant
- `influence`: Count of times others built on a participant's events
- `orphaned`: Set of new events nobody built on
- `referenceCount`: How many times each event was targeted

#### Pulse — Topic Allocation

**Purpose**: Shows whether meeting time is spent on what matters, or hijacked by a single topic.

- **Shape**: Organic streamgraph using `d3.stackOffsetWiggle` + `d3.curveBasis`.
- **Streams**: Colored topic bands that widen/narrow with attention over time.
- **Markers**: Vertical lines with labels for key moments (pivots, decisions).

**Key analytics**:
- Topic share (% of total attention)
- Topic duration (first and last mention)
- Drift score (whether opening and closing topics match)

**Engine computations** (`src/engine/topics.ts`):
- Gaussian-spread weighting: each event's weight bleeds +/-2.5 minutes with exponential decay
- Produces stacked stream data suitable for `d3.stack()`

#### Fracture Map — Concept Divergence

**Purpose**: Reveals false agreement — when everyone uses the same word but means different things.

- **Layout**: Spatial node arrangement (fixed x/y positions, not timeline-based).
- **Unified nodes**: Dark circles, sized by mention count.
- **Fractured nodes**: Explode into colored fragment rings (one per participant interpretation).
- **Tension lines**: Connect fragments to ghost center.
- **Bridges**: Dashed lines between related concepts being explicitly connected.
- **Resolution**: Green checkmark overlay when fragments are reconciled.

**Key analytics (Alignment Meter)**:
- Alignment score (0-100) with color coding: green (70+), orange (40-69), red (<40)
- Per-concept state breakdown: unified, fractured, bridged, merged, resolved

**Concept state machine** (`src/engine/concepts.ts`):
- States: `unified` → `fractured` → `bridged` → `merged` / `resolved`
- Scoring: unified/resolved = 100pts, merged = 75, bridged = 50, fractured = 10

### 4.2 Scenario Playback

Pre-built scenarios demonstrate common meeting patterns. Each includes:
- Title and description (shown during playback)
- Insight (revealed after full playback, with sparkle animation)
- Participant roster with assigned colors
- Full event timeline

**Playback controls**: Play/Pause, Step Forward/Back, Speed (0.5x / 1x / 2x), event counter.

**Playback engine** (`src/engine/time.ts`): `requestAnimationFrame`-based timer, 800ms per event base interval, adjusted by speed multiplier.

### 4.3 Manual Facilitator Input

Each visualization tab has a dedicated input panel optimized for speed (<3 seconds per annotation):

**River Delta Panel**:
- Speaker picker (colored buttons)
- Action: New Point / Builds On / Redirects
- For Builds/Redirects: click a node in the viz to select the target
- Optional note field

**Pulse Panel**:
- Topic selector (colored pills, inline creation of new topics)
- Weight: Low / Med / High
- Marker toggle for key moments
- Note field

**Fracture Map Panel**:
- Concept selector
- Action: Use / Fracture / Bridge / Merge / Resolve
- Note field

### 4.4 Combined Multi-Lens Scenarios

Two scenarios provide events for all three metaphors simultaneously. Switching tabs shows the same meeting through different lenses — what looks productive in one view reveals dysfunction in another.

### 4.5 Screenshot Export

One-click PNG export of the current visualization state using `html2canvas`.

### 4.6 URL State

Format: `#tab=river&scenario=river-usual-suspects`. Shareable links restore tab and scenario state. Uses `history.replaceState()` to avoid navigation side effects.

### 4.7 Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Space | Play / Pause |
| Left Arrow | Step back |
| Right Arrow | Step forward |
| 1 | Switch to River Delta |
| 2 | Switch to Pulse |
| 3 | Switch to Fracture Map |

Shortcuts are disabled when focus is in an input field.

## 5. Data Model

### Events

All events share a base structure:

```typescript
interface BaseEvent {
  id: string;        // Unique identifier
  t: number;         // Meeting minute (0-based)
  speaker: string;   // Participant ID
  timestamp: number; // Real timestamp
}
```

Three event kinds extend this:

| Kind | Key Fields | Description |
|------|-----------|-------------|
| `RiverEvent` | `type` (new/build/redirect), `target`, `label` | Participation contribution |
| `PulseEvent` | `topic`, `weight` (1-3), `marker` | Topic attention allocation |
| `FractureEvent` | `type` (use/fracture/bridge/merge/resolve), `concept`, `meaning`, `fragments[]` | Concept state change |

### Participants

```typescript
interface Participant {
  id: string;     // Single letter (A-H)
  name: string;   // Display name
  color: string;  // Hex color
  role?: string;
}
```

### Scenarios

```typescript
interface Scenario {
  id: string;
  title: string;
  description: string;
  insight: string;
  metaphor: 'river' | 'pulse' | 'fracture' | 'combined';
  participants: Participant[];
  events: MeetingEvent[];
  topics?: Topic[];
  concepts?: Concept[];
}
```

## 6. Pre-Built Scenarios

### River Delta (4)

| Scenario | Pattern | Key Insight |
|----------|---------|-------------|
| **The Usual Suspects** | 3 voices dominate, 5 silent | Volume without builds creates noise, not narrative |
| **The Quiet Redirect** | Dana speaks twice, reshapes everything | A thin tributary can become the main channel |
| **The Echo Chamber** | 3-person closed loop, 5 orphaned | Influence is concentrated, not earned |
| **The Healthy Meeting** | Cross-boundary builds, dense mesh | Shared understanding looks like braided rivers |

### Pulse (3)

| Scenario | Pattern | Key Insight |
|----------|---------|-------------|
| **The Runaway Train** | Strategy consumes 80%+ of airtime | One topic consuming all oxygen signals lack of structure |
| **The Pivot** | User research data shifts the entire stream | Collective reframing is visible as stream crossover |
| **The Balanced Sprint** | 5 topics get proportional attention | Even distribution reflects structured facilitation |

### Fracture Map (3)

| Scenario | Pattern | Key Insight |
|----------|---------|-------------|
| **The Definition Gap** | 4 of 5 concepts fracture unnoticed | Same word, different meanings = false consensus |
| **The Bridge Builder** | Fractures repaired through explicit bridging | Bridges are the antidote to fractures |
| **The Concept Graveyard** | Every concept fractures, none repaired | Illusion of discussion without shared understanding |

### Combined (2)

| Scenario | Pattern | Key Insight |
|----------|---------|-------------|
| **The Quarterly Review** | Dominance + topic hijacking + concept fracture | Same conversation, different dysfunction per lens |
| **The Breakthrough** | Meeting self-corrects across all three dimensions | Good facilitation is visible in data |

## 7. Technical Architecture

### Stack

| Layer | Technology |
|-------|-----------|
| UI Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS v4 (via `@tailwindcss/vite`) |
| Visualizations | D3.js v7 |
| UI Transitions | Framer Motion |
| State | Zustand (single store, feature-sliced) |
| Screenshot | html2canvas |

### D3/React Integration Pattern

React owns the SVG container. D3 owns everything inside it.

```
React Component
  └─ useRef<SVGSVGElement>
  └─ useEffect([visibleEvents])
       └─ d3.select(ref)
       └─ renderViz(svg, data, palette, callbacks)
            └─ svg.selectAll('*').remove()  // clear
            └─ ... D3 bindings ...          // rebuild
```

D3 rendering functions are pure functions in `src/viz/d3-*.ts`. They take `(svg, data, config)` and return nothing. Tooltip state flows back to React via callbacks.

### State Management

Single Zustand store (`src/store/meetingStore.ts`) with:
- **Shared state**: `participants`, `events`, `visibleCount`, `inputMode`, `activeTab`, `playing`, `playSpeed`, `activeScenario`
- **Key actions**: `loadScenario()`, `play()`, `pause()`, `stepForward()`, `stepBack()`, `addEvent()`, `setActiveTab()`
- **Selectors**: `useVisibleEvents()` (memoized slice), `useActiveScenario()`

### File Structure

```
src/
├── app/              # App.tsx entry point and shell layout
├── store/            # Zustand store + TypeScript types
├── components/
│   ├── layout/       # Header, TabBar, Sidebar
│   ├── shared/       # PlaybackControls, ScenarioSelector, InsightCallout, ScreenshotButton
│   ├── input/        # FacilitatorPanel, TopicTagger, ConceptTagger, ParticipantPicker
│   ├── river-delta/  # RiverDeltaViz, RiverDeltaSidebar, RiverDeltaFeed
│   ├── pulse/        # PulseViz, PulseLegend, PulseFeed
│   └── fracture-map/ # FractureMapViz, AlignmentMeter, FractureFeed
├── engine/           # influence.ts, topics.ts, concepts.ts, scenarios.ts, time.ts, keyboard.ts, hashState.ts
├── viz/              # d3-river.ts, d3-stream.ts, d3-fracture.ts, palettes.ts
└── styles/           # Tailwind + CSS custom properties
```

## 8. UI Layout

```
┌─────────────────────────────────────────────┐
│ Header (MeetingFlow title, Manual/Auto toggle) │
├─────────────────────────────────────────────┤
│ TabBar: [River Delta] [Pulse] [Fracture Map]  │
├─────────────────────────────────────────────┤
│ Scenario Selector | Playback Controls | Export │
├─────────────────────────────────────────────┤
│ Scenario Description / Insight Callout        │
├───────────────────────────────┬─────────────┤
│                               │  Sidebar     │
│   Visualization               │  (analytics, │
│   (D3 SVG)                    │   event feed)│
│                               │              │
├───────────────────────────────┴─────────────┤
│ Facilitator Panel (manual mode only)          │
└─────────────────────────────────────────────┘
```

- Sidebar is collapsible (260px fixed width when open)
- Dark theme for River Delta and Pulse; warm light theme for Fracture Map
- Typography: Fraunces (serif, headings) + DM Sans (sans-serif, body)
- Minimum supported width: 1024px

## 9. User Flows

### Scenario Playback (Primary)

1. User selects a tab (River Delta, Pulse, or Fracture Map)
2. Scenario selector shows relevant scenarios for that tab + combined scenarios
3. User clicks a scenario; events load, description appears
4. User clicks Play; visualization builds incrementally (800ms/event at 1x)
5. User can pause, step, adjust speed at any time
6. On completion, insight callout appears with sparkle animation
7. For combined scenarios, user switches tabs to see the same meeting through different lenses

### Live Facilitation (Manual Mode)

1. User toggles to Manual mode
2. Facilitator panel appears below the visualization
3. During the meeting, facilitator selects speaker + action + optional note
4. Event appears immediately in the visualization and feed
5. Sidebar analytics update in real time
6. Facilitator can switch tabs mid-meeting for different perspectives

### Post-Meeting Review

1. Load a scenario (or manual session data)
2. Step through events one at a time using arrow keys
3. Observe how dynamics evolved at each moment
4. Export screenshots at key moments for debrief presentations

## 10. Success Criteria

| Criterion | Target |
|-----------|--------|
| **3-second gut check** | First-time viewer can distinguish healthy vs. broken meeting within 3 seconds of looking at a visualization |
| **Annotation speed** | Manual facilitator annotation completes in <3 seconds (speaker + action + optional note) |
| **Mode parity** | Same scenario looks consistent in manual and automated modes |
| **Tab coherence** | Combined scenarios feel like different lenses on one meeting, not unrelated views |
| **Replay narrative** | Each scenario has a clear arc and "reveal" moment visible in the visualization |

## 11. Future Considerations

- **Mobile / tablet support**: Currently 1024px+ only; tablet input would suit live facilitation
- **Colorblind accessibility**: Distinct colors used but no pattern-based alternatives yet
- **Backend / persistence**: All state is ephemeral; saving/loading sessions would enable longitudinal analysis
- **Real-time collaboration**: Multiple facilitators annotating the same meeting simultaneously
- **AI-assisted annotation**: Automatic event detection from meeting transcripts
- **Meeting comparison**: Side-by-side replay of two meetings to compare patterns
- **Export formats**: PDF reports, CSV data export alongside screenshot PNG
