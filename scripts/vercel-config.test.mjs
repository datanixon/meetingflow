import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(cfg.headers[0].headers.map((h) => [h.key, h.value]));
const csp = Object.fromEntries(
  headers['Content-Security-Policy']
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const [name, ...vals] = d.split(/\s+/);
      return [name, vals];
    }),
);

describe('vercel.json', () => {
  it('rewrites every path to index.html so deep links serve the app', () => {
    expect(cfg.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
    expect(cfg.trailingSlash).toBe(false);
  });

  it('applies the headers to every path', () => {
    expect(cfg.headers[0].source).toBe('/(.*)');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('the CSP allows no external host and nothing but the site itself to connect', () => {
    expect(csp['default-src']).toEqual(["'self'"]);
    expect(csp['script-src']).toEqual(["'self'"]);
    expect(csp['connect-src']).toEqual(["'self'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['base-uri']).toEqual(["'self'"]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]);
    expect(headers['Content-Security-Policy']).not.toMatch(/https?:\/\//);
  });

  it('the CSP lets the app set its own inline styles and load its self-hosted fonts', () => {
    expect(csp['style-src']).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp['font-src']).toEqual(["'self'"]);
    expect(csp['img-src']).toEqual(["'self'", 'data:']);
  });

  it('declares no functions, so nothing runs at request time', () => {
    expect(cfg.functions).toBeUndefined();
    expect(cfg.crons).toBeUndefined();
  });
});
