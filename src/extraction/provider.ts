import type { StreamToken } from '../sources/types';
import type { Utterance } from '../intake/types';

// The LLM-backed extraction streams. River is heuristic, not LLM, so it is
// never requested from a provider.
export type ProviderKind = 'pulse' | 'fracture';

// Runs a model over a single chunk of utterances and returns the pulse/fracture
// tokens it found. Implementations: a real Claude/Azure/Bedrock/local provider
// (next plan) or the deterministic MockProvider (this plan). Each returned token
// is expected to carry evidence; the orchestrator validates and drops any that
// don't.
export interface ExtractionProvider {
  extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]>;
}
