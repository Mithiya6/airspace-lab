# Airspace Lab

**Live demo: [airspace-lab.mithiya.workers.dev](https://airspace-lab.mithiya.workers.dev)**

An airspace-awareness map for the San Francisco Bay Area, built from scratch on open data. It shows live air
traffic coloured by altitude, the FAA's Class B, C and D airspace around SFO, OAK and SJC, charted restrictions
(stadiums, national-security UAS areas, special-use airspace), TFRs, and a **drone check**: the FAA LAANC ceiling
for that grid cell and which airspace and restrictions apply at a chosen height. Those are **facts, not
authorization** — the app never answers "can I fly here?".

> **Not for operational use.** A personal portfolio project. It uses only public Unmanned Traffic Management (UTM)
> concepts and open data, and is not affiliated with any employer or commercial UTM product.

![Airspace Lab: map-first Bay Area view with live traffic, Class B/C/D airspace, airports, and hatched restrictions](docs/images/airspace-lab.png)

## What it does

- **Live traffic** from adsb.lol, refreshed every 10 s and paused while the tab is hidden.
- **Altitude colours and tails:** yellow when low, pale when high, grey on the ground; each aircraft draws a
  2-minute tail along its track.
- **Search** by callsign, registration, aircraft type or ICAO address. Picking a result selects the aircraft and flies the map to it.
- **Controlled airspace:** FAA Class B, C and D zones drawn in chart colours (B solid blue, C solid magenta,
  D dashed magenta). Click a zone, or pick it from a list, to see its floor, ceiling and hours.
- **LAANC grid:** FAA UAS Facility Map cells (30″ squares, ceilings 0–400 ft AGL). Off by default; numbers show
  when you zoom in. A 0 ft cell means LAANC cannot auto-approve there, not that the spot is a "no-fly".
- **TFRs and charted restrictions:** hatched TFR areas, dashed stadium circles (3 NM), and thin outlines for
  national-security UAS areas and special-use airspace. Both layers are on by default. A failed TFR feed says
  "TFRs unavailable", never "no TFRs".
- **Drone check:** turn on the toolbar tool, then click the map or type latitude and longitude in the Airspace
  panel. Choose a height 0–400 ft AGL (50 ft steps). Inspect lists the LAANC ceiling, Class B/C/D at that height,
  TFRs and charted restrictions at that point, approximate ground height, and the FAA's disclaimer in plain words.
- **Ceiling evidence:** every minute, the server records low ADS-B traffic over the LAANC grid. A map layer (off by
  default) tints each cell by its low passes in the last 24 h. A low pass means a manned aircraft seen no higher
  than 500 ft above that cell's drone ceiling, counted once per aircraft per 10 minutes. The drone check shows the
  checked cell, e.g. "6 low passes by 4 manned aircraft", next to how many of the 1,440 minutes were collected.
  It is evidence for review, not a ruling on the ceiling. "No low passes" is shown only when at least 80% of the
  minutes were collected; otherwise "Not enough data yet".
- **Inspect rail** for the selected aircraft (altitude, speed, track, vertical rate, position, and which Class B,
  C or D zone it is in) or for a clicked zone or drone-check point.
- **Airspace panel:** counts for the visible map area, a watch list of ADS-B aircraft below 1,000 ft MSL (lowest first,
  with the zone each is in), and the controlled airspace in view, one row per airport.
- **Map-first layout:** a command bar across the top, the map filling the rest, an inspect rail on the right when
  something is selected, and a status bar with "Not for operational use" and data credits. Layers and Airspace still
  float over the map until asked for. On phones, panels become bottom sheets.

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
| **"Which zone is this aircraft in?" as a pure function** (`zonesAt`): inside the outline *and* between floor and ceiling | Class B shelves start at different heights over the same ground; a 2D check alone would be wrong. Ray casting in 10 lines instead of a GIS library. | ADS-B reports pressure altitude. When a fresh regional METAR altimeter is available, the check uses QNH-corrected MSL; otherwise it keeps pressure altitude and the "approximate" label. |
| **Airports and weather on separate routes** (`/api/airports`, `/api/weather`) | Airport geometry changes about every 28 days; METARs change every few minutes. Separate caches, and a weather failure must not hide the airport layer. | The dashboard joins METAR to airport by ICAO. |
| **One regional QNH for airspace and nearby-traffic checks** | Nearest fresh station to the region centre (≤90 min, ≤60 km); pure helpers in `common/altitude.ts`. Never blocks the check when weather is down. | Ceiling-evidence collection still stores pressure altitude so historical counts stay comparable. |
| **AGL vs MSL kept apart** | Grid ceilings are AGL (`ceilingAglM`); Class B/C/D limits are MSL. The only conversion is `aglToMsl(height, ground)` so the drone check can reuse `zonesAt`. | Ground height is a 90 m model (Open-Meteo / Copernicus GLO-90), approximate. |
| **Facts, not verdicts** | FAA terms say relying on the UAS Facility Map "constitutes neither FAA authorization to operate nor evidence of compliance". Copy never says allowed, forbidden or no-fly; a test bans those words. | Readers must interpret the facts themselves. |
| **Grid as corners, not shapes** | Every cell is a 30″ square, so the server sends `{ southWest, ceilingAglM }` — about 180 KB instead of about 1.5 MB — paged from the FAA (2,000 features per request). | The client rebuilds the square from the corner. |
| **Open-Meteo instead of USGS for ground height** | USGS EPQS took 9–20 s and failed often. Open-Meteo is about 1 s. The BFF caches rounded points (7 days, 5,000 cap) because clients choose the click. | Free tier is non-commercial; 90 m resolution. |
| **Features compose through props, never imports** | Traffic, airspace, drone and restrictions stay independent: the dashboard wires inspect modes and layer order. | The dashboard is the one place that knows all four. |
| **Two routes for charted restrictions and TFRs** | A failed TFR feed must be a failed request, never an empty list that would look like "no TFRs". Charted layers (stadiums, security, SUA) stay on a 24 h cache; TFRs refresh about every 15 minutes. | The client fetches both; the drone check reports each independently. |
| **Stadiums as a 3 NM circle, "during events"** | FDC NOTAM 4/3621: up to 3,000 ft AGL, 1 hour before to 1 hour after covered events. Event times are not in the FAA layer. | The app never claims a stadium TFR is active now. |
| **tfr.faa.gov labelled unofficial** | The feed is public but undocumented. Dates in the XML are UTC. Anything unexpected fails the whole answer. | The Bay Area often has none; hatching may be unseen until one is published. |
| **Two Cloudflare Workers** | The main Worker serves the page and `/api`. A second Worker (`airspace-lab-cron`) runs only the minute collector, so its bundle stays free of Hono, zod and the chart parsers. | Two configs and two deploys (`npm run deploy:cron`, `npm run deploy`); a change to the collector ships separately from the site. |
| **Strict CSP** with a hash for React Aria's one injected style rule | No `'unsafe-inline'` anywhere. | The hash must be updated if React Aria changes that rule (the browser console names the new one). |
| **Ceiling evidence: a minute cron, D1, and a join at read time** | The cron stores only candidate sightings (inside a grid cell, at most 1,000 ft above its ceiling) to stay under D1's 100,000 free writes a day. Ceilings and ground heights are seeded once; each run looks up only that minute's cell keys in D1, so it never loads the full grid or the FAA feed. Pass counts are computed when the 15-minute cached route is read, so a re-seeded grid still applies to old sightings. Coverage (runs vs minutes) is monitored. Workers Paid is the fallback if the free CPU limit starts failing runs. | ADS-B only; heights are pressure altitude plus QNH when a METAR is available; passes counted per 10-minute bucket. Zero passes with low coverage means "not enough data", not a quiet cell. |
| **Per-IP rate limit** on `/api` (120 requests/min) | One client cannot use up the free request allowance for everyone. | Counts are per Cloudflare location and approximate; a strict global quota would need Durable Objects. |

## Architecture

```
Browser (React SPA)
  │  same origin: /, /assets/*, /api/*
  ▼
Main Worker (airspace-lab) ──── static assets (dist/, with security headers from public/_headers)
  │  /api/* only
  ▼
Hono app (server/app.ts) ── security headers ── rate limit ── routes
  │
  ▼
TrafficProvider ── adsblol (live) │ fixture (offline)
AirspaceProvider ── faa (live, cached 24 h) │ fixture (offline)
AirportProvider ── faa US_Airport (28 d) │ fixture (offline)
WeatherProvider ── aviationweather.gov METAR (5 min) │ fixture (offline)
UasGridProvider ── faa (paged, 24 h) │ fixture (offline)
ElevationProvider ── open-meteo (7 d, 5,000 points) │ fixture (offline)
RestrictionProvider ── faa (stadiums, NSUFR, SUA; 24 h) │ fixture (offline)
TfrProvider ── tfr.faa.gov (unofficial, ~15 min) │ fixture (offline)
EvidenceStore ── D1 (Worker) │ memory (Node dev, tests)

Cron Worker (airspace-lab-cron, every minute)
  scheduled() ── plain adsb.lol ── D1 keyed cell lookup ── QNH (KV) ── candidate sightings ── D1
GET /api/ceiling-evidence ── D1 join + group by cell ── shared cache (15 min, 1 h stale on failure)
GET /api/airports?region=… ── AirportProvider ── Cache-Control ~1 h (browser)
GET /api/weather?region=… ── WeatherProvider ── Cache-Control ~2 min (browser)
```

Deploy order: `npm run deploy:cron`, then `npm run deploy`. Only the cron Worker has a cron trigger. If collection ever moves between Workers again, keep the overlap to a minute or two: each Worker gets its own scheduled time inside the minute, so two Workers with a trigger both write a run (and both call adsb.lol) until one trigger is removed.

Locally, `npm run dev` runs the same Hono app on Node, and Vite proxies `/api` to it.

## Getting started

Requires Node 22+ and npm.

```bash
npm install
cp .env.example .env   # optional; defaults work out of the box
npm run dev            # web on http://localhost:3000, BFF on http://localhost:8787
```

Offline demo data instead of live sources: set `TRAFFIC_PROVIDER=fixture` and `AIRSPACE_PROVIDER=fixture` in `.env`.
`AIRSPACE_PROVIDER=fixture` also switches airports, weather (METAR), the LAANC grid, ground elevation, charted
restrictions and TFRs to offline fixtures, and seeds a few low passes in one San Carlos cell. In Node dev, ceiling
evidence lives in memory and starts empty; collected evidence only exists in the deployed Worker's D1.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite + BFF on Node together |
| `npm run dev:web` / `npm run dev:bff` | Vite only / BFF only (restarts on change) |
| `npm run dev:worker` | Build, then run the production Worker locally (`wrangler dev`) |
| `npm run typecheck` | `tsc -b` across app, server, Worker and tooling projects |
| `npm run lint` | ESLint |
| `npm test` | Vitest, single run (`npm run test:watch` to watch) |
| `npm run e2e` | Build, then scan the dashboard with Cypress + axe on offline fixture data |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run types:worker` | Regenerate Worker types after changing `wrangler.jsonc` |
| `npm run deploy:cron` | Deploy the collector Worker only (`wrangler.cron.jsonc`; no frontend build) |
| `npm run deploy` | Build and deploy the main Worker (page + `/api`) |

## Project layout

```
common/             zod schemas + types shared by client and server
                    (aircraft, airspace, airspaceQuery, uas, elevation, restrictions, restrictionQuery,
                    ceilingEvidence, units, regions, geo, errors)
server/
  app.ts            Hono routes, security headers, rate limiting (runtime-agnostic)
  index.ts          Node entry for local dev
  worker.ts         Main Cloudflare Worker entry (page + `/api`)
  cronWorker.ts     Collector Worker entry (minute cron only)
  env.ts            validated server config
  evidence/         EvidenceStore interface, D1 and memory stores, the cron's collector
  providers/        Traffic, Airspace, UasGrid, Elevation and Restriction interfaces;
                    adsblol, faa, faa-uas, faa-restrictions, faa-tfr, open-meteo and fixture providers;
                    shared fetchJson (timeout, size cap) and promiseCache (shared in-flight, failures not cached)
src/
  app/              routing, providers, dashboard (layout, map wiring, stores)
  api/              typed calls to our BFF only
  features/<name>/  traffic, airspace, drone, restrictions and evidence, each with a public API in index.ts;
                    features never import each other
  map/              generic map engine (MapLibre + deck.gl lifecycle, palette)
  shared/           UI primitives, units, hooks, config
  test/             Vitest setup, MSW server + handlers
migrations/         D1 schema for ceiling evidence (cells, sightings, collection_runs)
scripts/            one-off seed of the evidence cells (FAA grid + Open-Meteo ground heights)
public/_headers     CSP and other security headers for the page
wrangler.jsonc      Main Worker config: assets, rate limit, D1, KV, variables
wrangler.cron.jsonc Collector Worker config: cron trigger, D1, KV
```

## Environment variables

See [.env.example](.env.example). Server variables are validated in `server/env.ts`. Client variables (`VITE_*`)
are **public**, because they are bundled into the browser, and are validated in `src/shared/config/env.ts`.
Secrets only ever go in server variables. On Cloudflare, Worker variables are set in `wrangler.jsonc`, and local
overrides for `wrangler dev` go in `.dev.vars` (git-ignored).

| Variable | Meaning |
| --- | --- |
| `TRAFFIC_PROVIDER` | `adsblol` (default) or `fixture` |
| `AIRSPACE_PROVIDER` | `faa` (default) or `fixture`. Fixture also switches airports, weather, the UAS grid, elevation, charted restrictions and TFRs to offline data. |
| `BFF_PORT` | Local Node BFF port (default 8787) |
| `VITE_DEFAULT_REGION` | Region the dashboard opens on (`sfbay`) |

## Quality

- **TypeScript strict**, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; no `any`.
- **Tests:** Vitest + React Testing Library + MSW on the client; the Hono app is tested in-process with injected
  providers and limiters.
- **Accessibility:** landmarks, a single `h1`, keyboard-first search (React Aria ComboBox), a latitude/longitude
  field for the drone check, logical tab order with the map last, reduced motion respected when flying the map,
  and tabular figures so changing numbers never shift.
- **Performance:** the map and the search are lazy-loaded chunks; hashed assets are cached for a year.
- **CI** (GitHub Actions): typecheck, lint, test, build, plus an axe scan and layout checks in Cypress.

## Data sources and licences

| Source | Used for | Licence |
| --- | --- | --- |
| [adsb.lol](https://adsb.lol) | Live aircraft positions; the low passes counted for ceiling evidence | Data © adsb.lol contributors, [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [FAA Aeronautical Information Services](https://adds-faa.opendata.arcgis.com) | Class B, C and D airspace; Stadiums; Part-Time National Security UAS Flight Restrictions; Special Use Airspace; airports (`US_Airport`) | Published by the FAA for public use |
| [FAA UAS Facility Maps](https://adds-faa.opendata.arcgis.com) (`FAA_UAS_FacilityMap_Data`) | LAANC grid ceilings (0–400 ft AGL) | FAA, public use. Reliance on the map "constitutes neither FAA authorization to operate nor evidence of compliance". |
| [tfr.faa.gov](https://tfr.faa.gov) | Temporary flight restrictions (list + per-NOTAM XML) | Public FAA site; unofficial, undocumented feed. A failure is shown as "TFRs unavailable". |
| [Open-Meteo Elevation API](https://open-meteo.com) (Copernicus DEM GLO-90) | Ground height for the drone check | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); free for non-commercial use. Credit Copernicus and Open-Meteo. |
| [Aviation Weather Center Data API](https://aviationweather.gov/data/api/) | Latest METAR observations; QNH for airspace altitude correction | NOAA/NWS, public domain. One request per region, cached 5 minutes. The API allows 100 requests a minute. |
| [OpenFreeMap](https://openfreemap.org) | Basemap tiles and style | Tiles © OpenMapTiles, data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL) |
| [MapLibre GL JS](https://maplibre.org), [deck.gl](https://deck.gl) | Map rendering | BSD-3-Clause, MIT |
| Public Sans, JetBrains Mono (via Fontsource) | Fonts | SIL Open Font License 1.1 |

The ceiling-evidence counts are a database derived from adsb.lol data, so they fall under ODbL too. The
"Traffic © adsb.lol (ODbL)" credit stays on screen wherever they appear. There is no raw download of the stored
sightings: offering one would first need a reading of ODbL's share-alike terms.

**Known limit (M3):** ceiling-evidence collection and the evidence layer still use ADS-B pressure altitude. Changing
the collector to QNH-corrected MSL would redefine what the stored pass counts mean, so that stays for a later
milestone. Live airspace checks and nearby-traffic height use QNH when a fresh METAR is available.

## Docs

| Document | Purpose |
| --- | --- |
| [docs/design/night-ops-tokens.md](docs/design/night-ops-tokens.md) | Colour, type and layout tokens |
| [docs/learning/M0-foundation-log.md](docs/learning/M0-foundation-log.md) | How the foundation was built and why |

## Roadmap

- **M0 — Foundation:** tooling, BFF, shared types, env validation, tests, CI. ✅
- **M1 — Live traffic:** live aircraft on a map-first dashboard, search, details, airspace panel, deployed. ✅
- **M2 — Airspace:** FAA Class B/C/D airspace on the map, zone details, and which zone an aircraft is in. ✅
- **M5a — Drone check:** LAANC grid, ground elevation, click or type a point and height; facts, not a fly/no-fly verdict. ✅
- **M5b — Restrictions:** stadiums, national-security UAS restrictions, special-use airspace, TFRs, fed into the drone check. ✅
- **M3 — Airports and weather:** FAA airports + METAR on the map and in details; QNH correction for airspace checks. ✅
- **M4 — 3D:** airspace volumes and terrain.
