# MeetingFlow Deploy Record

> Deployment of this repo as a static, offline-only demo. Shipped 2026-10-06. The
> portfolio at justin.thetruthlayer.dev links here. The spec is section 6 of justin-pm-toolkit's
> `docs/superpowers/specs/2026-10-05-portfolio-site-design.md`.
>
> On 2026-12-03 this repository replaced the project's original private repository as the
> source the hosted project builds from. The production build from this repository at commit
> `8b4f71f` produced the same bundle as before, `index-DBwUS5Ca.js`. The human steps below
> record the deployment of October 2026 and are kept as written.

## What is live

| Thing | Value |
| --- | --- |
| Public URL | https://meetingflow.thetruthlayer.dev |
| Vercel URL | https://meetingflow-iota.vercel.app (production alias); team hostname `meetingflow-datanixon-8145s-projects.vercel.app` |
| Vercel project | `meetingflow`, team `datanixon-8145s-projects`, repo `datanixon/meetingflow`, Root Directory at the repo root, Build Command `npm run build:deploy`, Output Directory `dist`, Install Command default |
| Env vars | none |
| Functions, crons, database | none |
| DNS | Namecheap CNAME `meetingflow` to `da49a7c135ed6a28.vercel-dns-017.com` |
| Shipped | 2026-10-06, from `main` at e09fa0c (bundle `index-DBwUS5Ca.js`) |

Live proof on 2026-10-06, on the real domain: all four headers present with the `vercel.json`
values, `/anything` and `/sample-meeting.txt` return 200, Scenarios plays, Live Audio renders
disabled with its note, File mode runs the sample through speaker review to the heuristic
overview, console clean. The first build failed because the Build and Install commands were
entered with literal single quotes; the fix was to re-enter them without quotes. The bare
`meetingflow.vercel.app` is another project's deployment and is not ours.

## What works on the deployed site

Scenarios mode and File mode, fully offline. A visitor drops a `.vtt`, `.srt`, `.txt` or `.md`
transcript and gets all three lenses with heuristic Pulse and Fracture, badged as such in the
UI. The two sample transcripts in `public/` are served at `/sample-meeting.txt` and
`/sample-dupe-speakers.txt`; the UI has no sample button, so a visitor saves one and uploads it.

Live Audio renders disabled with a note. It needs a Deepgram key, which is a `VITE_` variable
and would ship in the client bundle. The deployed site sets no key. Locally, `.env.local`
turns it on. The LLM-grade extraction server under `server/` is not deployed either.

## The guard

`npm run build:deploy` runs `scripts/check-deploy-env.mjs` first, which fails the build if
`VITE_DEEPGRAM_API_KEY` or `VITE_EXTRACT_URL` is present anywhere `vite build` would read
it, even empty. The guard merges the process environment with the four env files Vite reads
for the production mode (`.env`, `.env.local`, `.env.production`, `.env.production.local`),
so a dashboard variable, a committed `.env` or `.env.production`, and a developer's
`.env.local` all trip it. On a machine with a `.env.local` that sets either
variable, use `npm run build` for a local build; `build:deploy` is meant to fail there.
Adding either variable to the Vercel project turns the next build red.

## Headers

`vercel.json` rewrites every path to `index.html` and sets a Content-Security-Policy with no
external host (`connect-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, and a strict
referrer policy. `scripts/vercel-config.test.mjs` pins the shape.

## Human steps (dashboard only, no CLI path)

1. Vercel Dashboard, Add New, Project. Import `datanixon/meetingflow`. The repo is private,
   so the Vercel GitHub app must be granted access to it first (GitHub, Settings,
   Applications, Vercel, Repository access).
2. Framework preset Vite. Root Directory left at the repo root. Build Command
   `npm run build:deploy`. Output Directory `dist`. Install Command `npm ci`.
3. Add no environment variables.
4. Settings, Deployment Protection, turn Vercel Authentication off so the preview URLs are
   public. The production custom domain is public regardless of this toggle.
5. After "ship it", open Settings, then Domains, add `meetingflow.thetruthlayer.dev`, then in
   Namecheap add the CNAME record Vercel shows. Wait for the certificate.

## Live proof

Run after the preview exists and again after production.

```bash
curl -sI https://<deployment>/ | grep -i -E "content-security-policy|x-frame-options|x-content-type-options|referrer-policy"
curl -s -o /dev/null -w "%{http_code}\n" https://<deployment>/anything
```

All four headers should be present with the values in `vercel.json`, and the deep link
should return `200`. In the Browser pane, open Scenarios and press play, then open File and load
`sample-meeting.txt`; read the console and expect no CSP violation.

## Operational notes

Nothing runs at request time and nothing costs money. A rebuild happens on every push to
`main`. To turn Live Audio on for a local demo, set `VITE_DEEPGRAM_API_KEY` in `.env.local`
and run `npm run dev`; never set it on the project.
