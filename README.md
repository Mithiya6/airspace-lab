# Airspace Lab

**Live demo: [airspace-lab.mithiya.workers.dev](https://airspace-lab.mithiya.workers.dev)**

An airspace-awareness map for the San Francisco Bay Area, built from scratch on open data. It shows live air
traffic coloured by altitude and the FAA's Class B, C and D airspace around SFO, OAK and SJC. It is an
awareness layer for manned traffic and controlled airspace: drone ceilings (UAS Facility Maps) and TFRs are the
next slices, so it does not yet answer "can I fly here?".

> **Not for operational use.** A personal portfolio project. It uses only public Unmanned Traffic Management (UTM)
> concepts and open data, and is not affiliated with any employer or commercial UTM product.

![Airspace Lab: live Bay Area traffic coloured by altitude, with the Airspace panel and an aircraft's details](docs/images/airspace-lab.png)

## What it does

- **Live traffic** from adsb.lol, refreshed every 10 s and paused while the tab is hidden.
- **Altitude colours and tails:** yellow when low, pale when high, grey on the ground; each aircraft draws a
  2-minute tail along its track.
- **Search** by callsign, registration, aircraft type or ICAO address. Picking a result selects the aircraft and flies the map to it.
- **Controlled airspace:** FAA Class B, C and D zones drawn in chart colours (B solid blue, C solid magenta,
  D dashed magenta). Click a zone, or pick it from a list, to see its floor, ceiling and hours.
- **Details card** for the selected aircraft: altitude, speed, track, vertical rate, position, and which
  Class B, C or D zone it is in.
- **Airspace panel:** counts for the visible map area, a watch list of ADS-B aircraft below 1,000 ft MSL (lowest first,
  with the zone each is in), and the controlled airspace in view, one row per airport.
- **Map-first layout:** the map fills the screen; panels float over it and stay hidden until asked for. On phones
  they become bottom sheets.

## Key decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| **Backend-for-frontend (Hono)** in front of every data source | The browser only calls its own `/api`. Upstream quirks, units and validation stay on the server, and a future API key never reaches the client. | One more moving part than calling adsb.lol from the browser. |
| **`TrafficProvider` interface** with `adsblol` and `fixture` implementations, injected into `createApp()` | Swap sources without touching routes; tests inject fakes; `fixture` gives an offline demo. | A small abstraction to maintain. |
| **Region allow-list** (`?region=sfbay`), not a free bounding box | A client can never ask the server to fetch the whole world. | Adding a region is a code change in `common/regions.ts`. |
| **Shared zod schemas** in `common/` | One definition gives the server's validation and the client's types. Upstream data is validated item by item; bad items are dropped, not fatal. | zod ships in both bundles. |
| **SI units internally** (metres, m/s), converted only for display | No mixed-unit bugs in the data path. | Every display needs a formatter. |
| **5 s shared in-flight cache** in the adsb.lol provider | However many visitors, the server calls adsb.lol at most about once per 5 s per instance. Failures are not cached. | Data can be up to 5 s older than upstream. |
| **MapLibre + deck.gl** (interleaved) | Open-source basemap with no access token; deck.gl draws thousands of aircraft on the GPU. | Two libraries in the map chunk, so it is lazy-loaded. |
| **Search instead of a full aircraft list** | A list does not scale past a few hundred aircraft; search plus the watch list stays useful at any size. | Aircraft on the map are not keyboard-reachable; search and the watch list are the accessible path. |
| **FAA airspace simplified on the FAA's server** (`maxAllowableOffset`, about 30 m) and cached for 24 hours | The Bay Area drops from 2.1 MB to about 32 KB; the FAA publishes every 8 weeks, so a day's cache loses nothing. A truncated answer is an error, not a partial map. | Shapes are about 30 m less precise than the source. |
| **"Which zone is this aircraft in?" as a pure function** (`zonesAt`): inside the outline *and* between floor and ceiling | Class B shelves start at different heights over the same ground; a 2D check alone would be wrong. Ray casting in 10 lines instead of a GIS library. | Uses pressure altitude, which can be a few hundred feet off true altitude, so the answer is labelled approximate. Local air pressure (M3) will correct it. |
| **Features compose through props, never imports** | Traffic and airspace stay independent: the dashboard passes an airspace row into the aircraft card and a reason function into the watch list. | The dashboard is the one place that knows both. |
| **Cloudflare Workers** for hosting | Hono runs there unchanged; one Worker serves the page and `/api` on one origin; no cold starts on the free plan. | A separate entry (`server/worker.ts`) and tsconfig for the Workers runtime. |
| **Strict CSP** with a hash for React Aria's one injected style rule | No `'unsafe-inline'` anywhere. | The hash must be updated if React Aria changes that rule (the browser console names the new one). |
| **Per-IP rate limit** on `/api` (120 requests/min) | One client cannot use up the free request allowance for everyone. | Counts are per Cloudflare location and approximate; a strict global quota would need Durable Objects. |

## Architecture

```
Browser (React SPA)
  │  same origin: /, /assets/*, /api/*
  ▼
Cloudflare Worker ──── static assets (dist/, with security headers from public/_headers)
  │  /api/* only
  ▼
Hono app (server/app.ts) ── security headers ── rate limit ── routes
  │
  ▼
TrafficProvider ── adsblol (live) │ fixture (offline)
AirspaceProvider ── faa (live, cached 24 h) │ fixture (offline)
```

Locally, `npm run dev` runs the same Hono app on Node, and Vite proxies `/api` to it.

## Getting started

Requires Node 22+ and npm.

```bash
npm install
cp .env.example .env   # optional; defaults work out of the box
npm run dev            # web on http://localhost:3000, BFF on http://localhost:8787
```

Offline demo data instead of live sources: set `TRAFFIC_PROVIDER=fixture` and `AIRSPACE_PROVIDER=fixture` in `.env`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite + BFF on Node together |
| `npm run dev:web` / `npm run dev:bff` | Vite only / BFF only (restarts on change) |
| `npm run dev:worker` | Build, then run the production Worker locally (`wrangler dev`) |
| `npm run typecheck` | `tsc -b` across app, server, Worker and tooling projects |
| `npm run lint` | ESLint |
| `npm test` | Vitest, single run (`npm run test:watch` to watch) |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run types:worker` | Regenerate Worker types after changing `wrangler.jsonc` |
| `npm run deploy` | Build and deploy to Cloudflare Workers |

## Project layout

```
common/             zod schemas + types shared by client and server (aircraft, airspace, units, regions, geo, errors)
server/
  app.ts            Hono routes, security headers, rate limiting (runtime-agnostic)
  index.ts          Node entry for local dev
  worker.ts         Cloudflare Workers entry
  env.ts            validated server config
  providers/        Traffic and Airspace provider interfaces; adsblol, faa and fixture providers;
                    shared fetchJson (timeout, size cap) and promiseCache (shared in-flight, failures not cached)
src/
  app/              routing, providers, dashboard (layout, map wiring, stores)
  api/              typed calls to our BFF only
  features/<name>/  traffic and airspace, each with a public API in index.ts; features never import each other
  map/              generic map engine (MapLibre + deck.gl lifecycle, palette)
  shared/           UI primitives, units, hooks, config
  test/             Vitest setup, MSW server + handlers
public/_headers     CSP and other security headers for the page
wrangler.jsonc      Worker config: assets, rate limit, variables
```

## Environment variables

See [.env.example](.env.example). Server variables are validated in `server/env.ts`. Client variables (`VITE_*`)
are **public**, because they are bundled into the browser, and are validated in `src/shared/config/env.ts`.
Secrets only ever go in server variables. On Cloudflare, Worker variables are set in `wrangler.jsonc`, and local
overrides for `wrangler dev` go in `.dev.vars` (git-ignored).

## Quality

- **TypeScript strict**, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; no `any`.
- **Tests:** Vitest + React Testing Library + MSW on the client; the Hono app is tested in-process with injected
  providers and limiters.
- **Accessibility:** landmarks, a single `h1`, keyboard-first search (React Aria ComboBox), logical tab order
  with the map last, reduced motion respected when flying the map, and tabular figures so changing numbers
  never shift.
- **Performance:** the map and the search are lazy-loaded chunks; hashed assets are cached for a year.
- **CI** (GitHub Actions): typecheck, lint, test, build.

## Data sources and licences

| Source | Used for | Licence |
| --- | --- | --- |
| [adsb.lol](https://adsb.lol) | Live aircraft positions | Data © adsb.lol contributors, [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [FAA Aeronautical Information Services](https://adds-faa.opendata.arcgis.com) | Class B, C and D airspace (Class Airspace layer, 8-week cycle) | Published by the FAA for public use |
| [OpenFreeMap](https://openfreemap.org) | Basemap tiles and style | Tiles © OpenMapTiles, data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL) |
| [MapLibre GL JS](https://maplibre.org), [deck.gl](https://deck.gl) | Map rendering | BSD-3-Clause, MIT |
| Public Sans, JetBrains Mono (via Fontsource) | Fonts | SIL Open Font License 1.1 |

## Docs

| Document | Purpose |
| --- | --- |
| [docs/design/night-ops-tokens.md](docs/design/night-ops-tokens.md) | Colour, type and layout tokens |
| [docs/learning/M0-foundation-log.md](docs/learning/M0-foundation-log.md) | How the foundation was built and why |

## Roadmap

- **M0 — Foundation:** tooling, BFF, shared types, env validation, tests, CI. ✅
- **M1 — Live traffic:** live aircraft on a map-first dashboard, search, details, airspace panel, deployed. ✅
- **M2 — Airspace:** FAA Class B/C/D airspace on the map, zone details, and which zone an aircraft is in. ✅
- **M3 — Airports and weather:** airports and METAR observations.
- **M4 — 3D:** airspace volumes and terrain.
- **M5 — Drone check:** click a point to see the UAS Facility Map ceiling and the restrictions that apply there.
