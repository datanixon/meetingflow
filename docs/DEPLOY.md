# MeetingFlow Deploy Record

> Deployment of this repo as a static, offline-only demo. Shipped on the date in
> "What is live" below (empty until Justin's "ship it"). The portfolio at
> justin.thetruthlayer.dev links here. Spec: justin-pm-toolkit
> `docs/superpowers/specs/2026-10-05-portfolio-site-design.md`, section 6.

## What is live

| Thing | Value |
| --- | --- |
| Public URL | https://meetingflow.thetruthlayer.dev (fill at ship) |
| Vercel URL | (fill at ship) |
| Vercel project | `meetingflow`, repo `datanixon/meetingflow`, Root Directory at the repo root, Build Command `npm run build:deploy`, Output Directory `dist` |
| Env vars | none |
| Functions, crons, database | none |
| DNS | Namecheap CNAME `meetingflow` to the project target (fill at ship) |
| Shipped | (date) |

## What works on the deployed site

Scenarios mode and File mode, fully offline. A visitor drops a `.vtt`, `.srt`, `.txt` or `.md`
transcript and gets all three lenses with heuristic Pulse and Fracture, badged as such in the
UI. The two sample transcripts in `public/` are the quickest path.

Live Audio renders disabled with a note. It needs a Deepgram key, which is a `VITE_` variable
and would ship in the client bundle. The deployed site sets no key. Locally, `.env.local`
turns it on. The LLM-grade extraction server under `server/` is not deployed either.

## The guard

`npm run build:deploy` runs `scripts/check-deploy-env.mjs` first, which fails the build if
`VITE_DEEPGRAM_API_KEY` or `VITE_EXTRACT_URL` is present in the build environment, even
empty. Vite reads `.env.local` only on a developer machine, so on Vercel only dashboard
variables reach the guard. Adding either variable to the project turns the next build red.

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
4. Settings, Deployment Protection, turn Vercel Authentication off so the preview and the
   site are public.
5. After "ship it": Settings, Domains, add `meetingflow.thetruthlayer.dev`, then in Namecheap
   add the CNAME record Vercel shows. Wait for the certificate.

## Live proof

Run after the preview exists and again after production.

```bash
curl -sI https://<deployment>/ | grep -i -E "content-security-policy|x-frame-options|x-content-type-options|referrer-policy"
curl -s -o /dev/null -w "%{http_code}\n" https://<deployment>/anything
```

Expected: all four headers present with the values in `vercel.json`, and `200` for the deep
link. In the Browser pane, open Scenarios and press play, then open File and load
`sample-meeting.txt`; read the console and expect no CSP violation.

## Operational notes

Nothing runs at request time and nothing costs money. A rebuild happens on every push to
`main`. To turn Live Audio on for a local demo, set `VITE_DEEPGRAM_API_KEY` in `.env.local`
and run `npm run dev`; never set it on the project.
