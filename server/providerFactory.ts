import { MockProvider, type ExtractionProvider } from '../src/extraction';
import { ClaudeProvider } from './ClaudeProvider';

export interface ProviderEnv {
  PROVIDER?: string;
  ANTHROPIC_API_KEY?: string;
  PROVIDER_MODEL?: string;
}

// Selects the extraction provider from env. Defaults to the offline MockProvider
// when explicitly requested or when no Anthropic API key is configured, so the
// service runs zero-config; uses ClaudeProvider when a key is present.
export function createProvider(env: ProviderEnv): ExtractionProvider {
  if (env.PROVIDER === 'mock' || !env.ANTHROPIC_API_KEY) {
    return new MockProvider();
  }
  return new ClaudeProvider(env.ANTHROPIC_API_KEY, env.PROVIDER_MODEL ?? 'claude-opus-4-8');
}
