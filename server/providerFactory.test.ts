import { describe, it, expect } from 'vitest';
import { createProvider } from './providerFactory';
import { MockProvider } from '../src/extraction';
import { ClaudeProvider } from './ClaudeProvider';

describe('createProvider', () => {
  it('returns MockProvider when PROVIDER is mock', () => {
    expect(createProvider({ PROVIDER: 'mock', ANTHROPIC_API_KEY: 'sk-x' })).toBeInstanceOf(MockProvider);
  });

  it('returns MockProvider when no API key is configured (offline default)', () => {
    expect(createProvider({})).toBeInstanceOf(MockProvider);
  });

  it('returns ClaudeProvider when an API key is present and PROVIDER is not mock', () => {
    expect(createProvider({ ANTHROPIC_API_KEY: 'sk-x' })).toBeInstanceOf(ClaudeProvider);
  });
});
