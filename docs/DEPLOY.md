# Deploying the Redline demo

Redline itself is self-hosted: the .NET backend, PostgreSQL and the React client run on your own
machine or server (see the [handbook](handbook.md)). The client can also be built as a public,
backend-free **demo** that runs entirely in the browser on fictional sample data.

## Public demo on Render

`render.yaml` (repo root) deploys the demo only: a free static site named `redline-demo`, built
with `VITE_DEMO=only`. Visitors get a landing page and a sample-data demo with a guided tour. It
has no backend, no database and no secrets.

1. In the [Render dashboard](https://dashboard.render.com), choose **New → Blueprint**, connect
   this repository, and apply `render.yaml`.
2. Deploy. The site rebuilds on every push to the connected branch.

The blueprint builds with `cd client && npm ci && npm run build`, publishes `client/dist`, and
rewrites every path to `/index.html` so react-router deep links (for example `/author-tests/48`)
work on reload.

## Build options

| `VITE_DEMO` | What the client offers |
|---|---|
| `off` (default, or unset) | The normal app: sign in to your own backend. No demo code runs. |
| `on` | Sign in, plus "Explore the demo" under the sign-in form |
| `only` | A landing page and the demo only; no backend needed |

The demo opens at `?demo` and stays on for the browser tab until the visitor clicks **Exit demo**
in the app bar. Try it locally:

```powershell
cd client
$env:VITE_DEMO = "only"; npm run build; npx vite preview   # then open http://localhost:4173/?demo
```

## What the demo is

- **Sample data.** A made-up outdoor-gear shop, "Contoso Outdoor", with an Azure DevOps project
  called "Storefront", tickets from #1001, invented people and `example.com` hosts
  (`client/src/demo/fixtures.ts`). Nothing is real.
- **No network calls to `/api`.** In demo mode the client swaps its transports
  (`client/src/demo/install.ts`): an axios adapter answers every API call from an in-memory store
  (`adapter.ts`, `store.ts`), a stand-in `EventSource` replays scripted agent runs at a watchable
  pace (`streams.ts`, `runs.ts`), and report/preview/download links become local `blob:` pages
  (`html.ts`).
- **Interactive.** Approving drafts, pushing to Azure DevOps, starting a test run, a QA Loop scan,
  a Playwright run, a report or a schema scan all work and update the screens. Changes live in the
  tab's memory and reset on reload.
- **Guided tour.** A welcome dialog offers the tour on first open; **Help** in the app bar reopens it.
  Steps target elements by their `data-tour` attribute (`client/src/demo/DemoTour.tsx`).

When adding a new API call to the client, add a matching route in `client/src/demo/adapter.ts`
so the demo keeps answering it (an unmatched call logs `[demo] no sample data for …` in the
browser console and returns 404).
