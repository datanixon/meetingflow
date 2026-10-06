import { describe, it, expect } from 'vitest';
import { forbiddenDeployEnv, FORBIDDEN } from './check-deploy-env.mjs';

describe('forbiddenDeployEnv', () => {
  it('names the two client-bundle variables', () => {
    expect(FORBIDDEN).toEqual(['VITE_DEEPGRAM_API_KEY', 'VITE_EXTRACT_URL']);
  });

  it('returns nothing for a clean environment', () => {
    expect(forbiddenDeployEnv({ NODE_ENV: 'production', VERCEL: '1' })).toEqual([]);
  });

  it('returns every forbidden name that is set, even to an empty string', () => {
    expect(forbiddenDeployEnv({ VITE_DEEPGRAM_API_KEY: 'x' })).toEqual(['VITE_DEEPGRAM_API_KEY']);
    expect(forbiddenDeployEnv({ VITE_DEEPGRAM_API_KEY: '', VITE_EXTRACT_URL: '/api/extract' })).toEqual([
      'VITE_DEEPGRAM_API_KEY',
      'VITE_EXTRACT_URL',
    ]);
  });
});
