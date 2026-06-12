# MeetingFlow

## Project Overview
Real-time meeting narrative visualizer with three D3.js visual metaphors:
- **River Delta**: Participation influence via swim lanes and contribution graphs
- **Pulse**: Topic allocation via streamgraph
- **Fracture Map**: Concept divergence via node fracture visualization

## Development Commands
- `npm run dev` — Start dev server
- `npm run build` — Production build
- `npm run preview` — Preview production build

## Tech Stack
- React 19 + TypeScript + Vite
- Tailwind CSS v4 (via @tailwindcss/vite plugin)
- D3.js v7 (renders inside React refs — React owns container, D3 owns SVG internals)
- Framer Motion (UI transitions only, not D3 visualizations)
- Zustand (single store, sliced by feature)

## Code Conventions
- D3 rendering functions live in `src/viz/d3-*.ts` — pure functions taking (svg, data, config)
- React viz components are thin wrappers: useRef + useEffect + d3.select(ref)
- Scenario data ported from HTML simulator files — do NOT reinvent
- Facilitator panels: under 3 seconds per annotation, no modals/multi-step flows

## Architecture
See `meetingflow-claude-code-prompt.md` for full file structure and build sequence.
