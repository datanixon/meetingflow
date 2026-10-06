#!/usr/bin/env node
// Deploy build guard. The deployed MeetingFlow is offline only, with no Deepgram
// key and no extraction server. Both are VITE_ variables and would ship in the
// client bundle, so the build fails if either is present anywhere vite build
// would read it. That is the process environment merged with the env files Vite
// reads for the production mode, which covers dashboard variables, a committed
// .env or .env.production, and a developer's .env.local alike.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FORBIDDEN = ['VITE_DEEPGRAM_API_KEY', 'VITE_EXTRACT_URL'];

export function forbiddenDeployEnv(env) {
  return FORBIDDEN.filter((name) => Object.prototype.hasOwnProperty.call(env, name));
}

// The four env files vite build reads for a mode, in Vite's precedence order.
// Parsed here rather than through Vite's loadEnv, which also folds in the real
// process environment and so cannot be isolated in a test or run without vite
// resolvable from the working directory.
export const envFilesFor = (mode) => ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];

export function readEnvFiles(cwd, mode = 'production', prefix = 'VITE_') {
  const out = {};
  for (const name of envFilesFor(mode)) {
    const file = join(cwd, name);
    if (!existsSync(file)) continue;
    for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!m || !m[1].startsWith(prefix)) continue;
      const rest = m[2].trim();
      const quote = rest[0] === '"' || rest[0] === "'" ? rest[0] : null;
      const close = quote ? rest.indexOf(quote, 1) : -1;
      out[m[1]] = quote && close > 0 ? rest.slice(1, close) : rest.replace(/\s+#.*$/, '');
    }
  }
  return out;
}

// Everything vite build would see for VITE_ names: the env files in cwd with the
// process environment layered on top, as Vite itself layers them.
export function collectBuildEnv(cwd, processEnv = process.env) {
  return { ...readEnvFiles(cwd), ...processEnv };
}

const isMain = process.argv[1] && process.argv[1].split('\\').join('/').endsWith('check-deploy-env.mjs');
if (isMain) {
  const present = forbiddenDeployEnv(collectBuildEnv(process.cwd()));
  if (present.length) {
    console.error(`[deploy-env] refusing to build: ${present.join(', ')} present in the build environment. The deployed site is offline only; remove the variable from the Vercel project.`);
    process.exit(1);
  }
  console.log('[deploy-env] OK: no client-bundle secrets in the build environment.');
}
