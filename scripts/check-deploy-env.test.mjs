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

import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { collectBuildEnv, readEnvFiles } from './check-deploy-env.mjs';

describe('collectBuildEnv reads what vite build reads', () => {
  it('sees a VITE_ variable from a committed-style .env.production file, not only process.env', () => {
    const dir = mkdtempSync(join(tmpdir(), 'deployenv-'));
    try {
      writeFileSync(join(dir, '.env.production'), 'VITE_DEEPGRAM_API_KEY=dg_from_file\n');
      expect(forbiddenDeployEnv(collectBuildEnv(dir, {}))).toEqual(['VITE_DEEPGRAM_API_KEY']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('sees a plain .env file too, and merges process.env on top', () => {
    const dir = mkdtempSync(join(tmpdir(), 'deployenv-'));
    try {
      writeFileSync(join(dir, '.env'), 'VITE_EXTRACT_URL=/api/extract\n');
      expect(forbiddenDeployEnv(collectBuildEnv(dir, { VITE_DEEPGRAM_API_KEY: 'x' }))).toEqual([
        'VITE_DEEPGRAM_API_KEY',
        'VITE_EXTRACT_URL',
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is empty for a directory with no env files and a clean process env', () => {
    const dir = mkdtempSync(join(tmpdir(), 'deployenv-'));
    try {
      expect(forbiddenDeployEnv(collectBuildEnv(dir, { VERCEL: '1' }))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('readEnvFiles parses the way vite does for the cases that matter here', () => {
  it('skips comments and blank lines, strips quotes, ignores non-VITE names, and lets .env.production.local win', () => {
    const dir = mkdtempSync(join(tmpdir(), 'deployenv-'));
    try {
      writeFileSync(join(dir, '.env'), '# comment\n\nANTHROPIC_API_KEY=secret\nVITE_EXTRACT_URL="/api/extract"\n');
      writeFileSync(join(dir, '.env.production.local'), "VITE_EXTRACT_URL='/override' # trailing\n");
      expect(readEnvFiles(dir)).toEqual({ VITE_EXTRACT_URL: '/override' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
