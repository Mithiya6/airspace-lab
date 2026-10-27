# Airspace Lab

A portfolio Unmanned Traffic Management (UTM) web platform built from scratch on open data:
live air traffic on an accessible map, with a small backend-for-frontend (BFF) in front of public data sources.

> Personal project. It uses only public UTM concepts and open data (e.g. adsb.lol, OpenSky) and is not
> affiliated with any employer or commercial UTM product.

## Stack

| Layer   | Choice                                                                    |
| ------- | ------------------------------------------------------------------------- |
| Client  | Vite, React 19, TypeScript (strict), React Router, Tailwind CSS           |
| State   | TanStack Query (server state), Zustand (UI state)                         |
| Map     | MapLibre GL JS + deck.gl (`@deck.gl/maplibre`) — no access token          |
| BFF     | Hono on Node (`server/`), same-origin `/api`                              |
| Shared  | zod schemas in `common/`, imported by client and server (`@common`) |
| Testing | Vitest, React Testing Library, MSW; Cypress + cypress-axe (planned)       |
| CI      | GitHub Actions: typecheck, lint, test, build                              |

## Getting started

Requires Node 22+ and npm.

```bash
npm install
cp .env.example .env   # optional; defaults work out of the box
npm run dev            # web on http://localhost:3000, BFF on http://localhost:8787
```

In dev, Vite proxies `/api/*` to the BFF, so the browser only ever talks to its own origin.

## Scripts

| Script              | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Vite + BFF together (via `concurrently`)            |
| `npm run dev:web`   | Vite only                                           |
| `npm run dev:bff`   | BFF only, restarts on change (`tsx watch`)          |
| `npm run typecheck` | `tsc -b` across app, server and tooling projects    |
| `npm run lint`      | ESLint                                              |
| `npm test`          | Vitest, single run (`npm run test:watch` to watch)  |
| `npm run build`     | Typecheck + production client build into `dist/`    |

## Project layout

```
common/             zod schemas + inferred types shared by client and server
  regions.ts        region ids, names, data bounds (env only selects which one)
server/             Hono BFF (app.ts = routes, index.ts = Node listener, env.ts = validated config)
src/
  app/              routing, providers, dashboard page
  api/              typed calls to our BFF only (health.ts now; traffic.ts later)
  features/<name>/  one folder per feature; public API via index.ts; features never import each other
  map/              map engine (MapLibre + deck.gl lifecycle)
  shared/           ui, units, hooks, config (validated client env)
  test/             Vitest setup, MSW server + handlers, render helpers
```

## Environment variables

See [.env.example](.env.example). Server variables are validated in `server/env.ts`; client variables
(`VITE_*`, which are **public** — bundled into the browser) are validated in `src/shared/config/env.ts`.
Secrets only ever go in server variables.

## Docs

| Document | Purpose |
| --- | --- |
| [docs/design/night-ops-tokens.md](docs/design/night-ops-tokens.md) | Colour, type, layout tokens |
| [docs/learning/M0-foundation-log.md](docs/learning/M0-foundation-log.md) | How M0 was built and why |

Folder rules live in the **Project layout** section above. A longer architecture page can be added later if you want it.

## Roadmap

- **M0 — Foundation:** tooling, BFF, shared types, env validation, tests, CI. ✅
- **M1 — Live traffic:** live aircraft on the map with an accessible list view.
