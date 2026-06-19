import type { Concept } from '../store/types';

// === Honest limitations =====================================================
// No labeled-meeting dataset exists, so none of these are statistically
// calibrated. Share-based cutoffs are on normalized, participant-count-
// independent scales (relativeDominance, normalizedEntropy ∈ [0,1]); time and
// weight constants are reasonable defaults. The Overview letter grade is
// suppressed in heuristic mode for this reason (see OverviewView).
// Basis tags: `principled` (derived from structure), `heuristic-default`
// (reasonable uncalibrated default), `uncalibrated` (arbitrary, no data).
// ============================================================================

// --- Floor dominance (normalized: relativeDominance ∈ [0,1]) ---
export const DOMINANCE_FLOOR_VERDICT = 0.34; // principled-scale: top speaker a third of the way from fair share to monopoly → "dominated"; consumer overviewData
export const DOMINANCE_FLOOR_HEAVY = 0.5;    // principled-scale: halfway to monopoly → heavier grade penalty; consumer overviewData
export const DOMINANCE_FLOOR_ALERT = 0.5;    // principled-scale: sustained dominance that fires the River alert; consumer streamingInfluence

// --- Topic concentration (normalized: relativeDominance over topic shares) ---
export const DOMINANCE_TOPIC = 0.55;         // principled-scale: one topic this far past fair share (1/numTopics) → "dominant topic"; consumer streamingTopics

// --- Temporal topic drift (JS divergence ∈ [0,1]) ---
export const DRIFT_PENALTY_THRESHOLD = 0.3;  // heuristic-default: half-to-half topic shift large enough to flag drift; consumers overviewData, PulseLegend

// --- Concept alignment ---
export const ALIGNMENT_ALERT_THRESHOLD = 40; // heuristic-default: alignment (0-100) below which the Fracture alert fires; consumers streamingConcepts, alerts
export const STATE_WEIGHTS: Record<Concept['state'], number> = { // uncalibrated: relative "worth" of each concept state in the 0-100 alignment score; consumer streamingConcepts
  unified: 100,
  resolved: 100,
  merged: 75,
  absorbed: 60,
  bridged: 50,
  fractured: 10,
};

// --- Overview composite grade ---
export const FLOOR_PENALTY_HEAVY = 18; // heuristic-default: composite points docked for heavy floor dominance; consumer overviewData
export const FLOOR_PENALTY_SOME = 10;  // heuristic-default: composite points docked for moderate floor dominance; consumer overviewData
export const DRIFT_PENALTY = 10;       // heuristic-default: composite points docked for high topic drift; consumer overviewData
export const GRADE_A = 85;             // heuristic-default: composite cutoff for grade A; consumer overviewData
export const GRADE_B = 70;             // heuristic-default: composite cutoff for grade B; consumer overviewData
export const GRADE_C = 50;             // heuristic-default: composite cutoff for grade C (D below); consumer overviewData

// --- Time / debounce knobs (seconds / ms) ---
export const WINDOW_SEC = 120;                   // heuristic-default: recency window for "recent floor share"; consumer streamingInfluence
export const SUSTAINED_IMBALANCE_SEC = 30;       // heuristic-default: min sustained imbalance before the River alert; consumer alerts
export const SUSTAINED_DOMINANT_TOPIC_SEC = 180; // heuristic-default: min sustained topic dominance before the Pulse alert; consumer alerts
export const COOLDOWN_MS = 60_000;               // heuristic-default: per-lens alert debounce; consumer alerts
