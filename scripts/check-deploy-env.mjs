#!/usr/bin/env node
// Deploy build guard. The deployed MeetingFlow is offline only: no Deepgram key,
// no extraction server. Both are VITE_ variables and would ship in the client
// bundle, so the build fails if either is present in the build environment.
// Vite reads .env.local only on a developer machine; on Vercel only dashboard
// variables reach this process, which is exactly what this guards.

export const FORBIDDEN = ['VITE_DEEPGRAM_API_KEY', 'VITE_EXTRACT_URL'];

export function forbiddenDeployEnv(env) {
  return FORBIDDEN.filter((name) => Object.prototype.hasOwnProperty.call(env, name));
}

const isMain = process.argv[1] && process.argv[1].split('\\').join('/').endsWith('check-deploy-env.mjs');
if (isMain) {
  const present = forbiddenDeployEnv(process.env);
  if (present.length) {
    console.error(`[deploy-env] refusing to build: ${present.join(', ')} present in the build environment. The deployed site is offline only; remove the variable from the Vercel project.`);
    process.exit(1);
  }
  console.log('[deploy-env] OK: no client-bundle secrets in the build environment.');
}
