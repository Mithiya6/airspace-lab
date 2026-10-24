# Airspace Lab — Learning Log, Milestone M0 (Foundation)

Continues from my own steps 1–5:
1 README · 2 `npm create vite@latest . -- --template react-ts` · 3 Vite port 3000 · 4 `.env` in `.gitignore` · 5 `npm install mapbox-gl`

Each step below has: **What**, **How** (command / file), **Why**, and sometimes **Interview note**.

---

## Part A — Dependencies

### 6. Replace Mapbox with MapLibre + deck.gl

**How**

```bash
npm uninstall mapbox-gl
npm install maplibre-gl @deck.gl/core @deck.gl/layers @deck.gl/maplibre
```

Also removed `VITE_MAPBOX_ACCESS_TOKEN` from `.env.example`.

**Why**

- `mapbox-gl` v2+ is proprietary and needs a token; every map load is billed to the account.
- MapLibre is the open-source (BSD) fork of Mapbox GL v1. Same API style, no token.
- deck.gl draws the data layers (aircraft, paths, 3D airspace volumes) on top of the map.
  - `@deck.gl/core` = engine, `@deck.gl/layers` = ready-made layers, `@deck.gl/maplibre` = glue to MapLibre.
- Map tiles will come from OpenFreeMap (free, no key).

**Interview note:** "Open fork avoids vendor lock-in, billing risk and a token exposed in the bundle."

### 7. Install runtime libraries

**How**

```bash
npm install react-router @tanstack/react-query zustand zod hono @hono/node-server
```

**Why each one**

| Package | Job |
| --- | --- |
| `react-router` | URL → page routing |
| `@tanstack/react-query` | **Server state**: fetching, caching, polling, retries, loading/error states |
| `zustand` | **UI state**: e.g. which aircraft is selected. Tiny, no Provider needed |
| `zod` | Runtime validation of data + TypeScript types inferred from the same schema |
| `hono` | Small, fast web framework for the BFF (backend-for-frontend) |
| `@hono/node-server` | Runs a Hono app on Node.js |

**Interview note:** server state (owned by the server, can go stale) and UI state (owned by the browser) are different
problems, so they get different tools. Never copy server data into Zustand — store only the ID.

### 8. Install dev-only tools

**How**

```bash
npm install -D tailwindcss @tailwindcss/vite tsx concurrently vitest jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom msw
```

**Why each one**

| Package | Job |
| --- | --- |
| `tailwindcss` + `@tailwindcss/vite` | Tailwind v4; the Vite plugin replaces the old PostCSS setup |
| `tsx` | Runs TypeScript files directly in Node (for the BFF), with watch mode |
| `concurrently` | Runs two commands at once (Vite + BFF) with one `npm run dev` |
| `vitest` | Test runner that reuses the Vite config (aliases, plugins) |
| `jsdom` | Fake browser DOM so React components can render in Node tests |
| `@testing-library/react` (+ `/dom`) | Render components and query them like a user would (by role/text) |
| `@testing-library/jest-dom` | Extra matchers: `toBeInTheDocument()`, `toHaveTextContent()` |
| `msw` | Mock Service Worker: intercepts `fetch` in tests and returns fake responses |

**dependencies vs devDependencies:** `-D` = only needed to build/test, not to run the app. `hono` is a normal
dependency because the server needs it at runtime.

> npm 11 printed a warning that esbuild's install script didn't run (`allowScripts`). It still works because esbuild
> ships its binary as a separate package. Can be approved later with `npm install-scripts approve esbuild`.

---

## Part B — Clean up the template

### 9. Delete starter boilerplate

**How:** deleted `src/App.tsx`, `src/App.css`, `src/assets/`, `public/icons.svg`, and the old `dist/` build folder.

**Why:** template demo code only. `dist/` is build output (already git-ignored) and is recreated by `npm run build`.

### 10. Proper `index.html` and favicon

**How** — in [index.html](../../index.html):

```html
<html lang="en" dir="ltr">
<meta name="description" content="Airspace Lab — an open-data Unmanned Traffic Management (UTM) demo ..." />
<meta name="theme-color" content="#0b1220" />
<title>Airspace Lab — Live UTM Traffic</title>
```

Replaced `public/favicon.svg` (Vite logo) with a simple aircraft icon.

**Why**

- `lang` → screen readers pick the right pronunciation (WCAG 3.1.1).
- `dir="ltr"` → explicit now, so switching to Arabic (`rtl`) later is one change.
- `description` → shown in search results and link previews.
- `<title>` → first thing a screen reader announces; also the tab name.

---

## Part C — TypeScript configuration

### 11. Turn on strict type checking

**How** — in [tsconfig.app.json](../../tsconfig.app.json):

```jsonc
"strict": true,
"noUncheckedIndexedAccess": true,
"exactOptionalPropertyTypes": true,
"noImplicitOverride": true,
```

**What each flag does**

- `strict` — turns on the whole strict family (`strictNullChecks`, `noImplicitAny`, …). The template didn't have it.
- `noUncheckedIndexedAccess` — `arr[0]` is typed `T | undefined`. Forces you to handle "not there".
- `exactOptionalPropertyTypes` — `{ a?: string }` means "may be missing", **not** "may be `undefined`".
- `noImplicitOverride` — class methods that override must say `override`.

**Why:** cheap to enable on an empty project, painful later. Catches real bugs (e.g. empty API arrays).

### 12. Split TypeScript into three projects

**How**

- [tsconfig.json](../../tsconfig.json) only lists references:
  ```json
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.server.json" },
    { "path": "./tsconfig.node.json" }
  ]
  ```
- `tsconfig.app.json` → `src/` + `common/` (browser: has `DOM` types).
- `tsconfig.server.json` → **new**, `server/` + `common/` (Node: has `node` types, no `DOM`).
- `tsconfig.node.json` → `vite.config.ts` (build tooling). Also added `"strict": true` here.

**Why:** each environment gets the right globals. Server code can't accidentally use `window`; browser code can't
use `process`. `tsc -b` ("build mode") checks all three.

### 13. `@common/*` path alias

**How** — in both `tsconfig.app.json` and `tsconfig.server.json`:

```json
"paths": { "@common/*": ["./common/*"] }
```

and in `vite.config.ts`:

```ts
const commonDir = fileURLToPath(new URL('./common', import.meta.url))
resolve: { alias: [{ find: /^@common\//, replacement: `${commonDir}/` }] }
```

**Why both places?** `tsconfig` `paths` only tells **TypeScript** (type checking) where to look. It does not change
the actual import at runtime. **Vite** needs its own alias for the browser bundle. On the server, `tsx` reads
`tsconfig` paths itself, so no extra step.

**Usage:** `import { HealthResponse } from '@common/health.ts'` — same import on client and server.

---

## Part D — Shared types in `common/` (zod) — folder was first named `contracts/`, renamed to `common/`

### 14. `common/health.ts` and `common/error.ts`

**How** — [common/health.ts](../../common/health.ts):

```ts
export const HealthResponse = z.object({
  status: z.literal('ok'),
  time: z.iso.datetime(),
})
export type HealthResponse = z.infer<typeof HealthResponse>
```

[common/error.ts](../../common/error.ts) defines `ApiError = { error: { code, message } }` — the body of every
failed `/api` response.

**Why**

- One schema gives **two things**: a runtime validator (`HealthResponse.parse(json)`) and a type (`z.infer`).
- Same name for value and type is allowed in TS (they live in different "namespaces") and reads nicely.
- TypeScript types disappear at runtime; an API can still send anything. zod checks the real data at the boundary.
- A single error shape means the client handles all errors one way.

**Interview note:** "Validate at the edges, trust inside." Bad data fails at the fetch, not deep inside a component.

---

## Part E — The BFF (backend-for-frontend)

### 15. `server/env.ts` — validated server config

**How** — [server/env.ts](../../server/env.ts):

```ts
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BFF_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
})
export const env = parseServerEnv(process.env)
```

**Why**

- Env vars are always strings (or missing). `z.coerce.number()` turns `"8787"` into `8787`.
- **Fail fast:** if config is wrong, the server stops at startup with every problem listed (`z.prettifyError`),
  instead of crashing later on the first request.
- Secrets (e.g. OpenSky client secret, later) go **only** here — never in `VITE_*`.

### 16. `server/app.ts` and `server/index.ts`

**How**

- [server/app.ts](../../server/app.ts): `new Hono().basePath('/api')`, route `GET /health`, plus `notFound` (404) and
  `onError` (500), both returning the `ApiError` shape.
- [server/index.ts](../../server/index.ts): only starts the listener:
  ```ts
  serve({ fetch: app.fetch, port: env.BFF_PORT }, (info) => console.log(...))
  ```

**Why split?** Tests can call `app.request('/api/health')` directly — no real port, no network, fast.

**Why a BFF at all?** Hides secrets/API keys, merges and normalises different data providers, avoids CORS problems,
and lets us cache upstream calls.

### 17. Vite proxy `/api` → BFF

**How** — in [vite.config.ts](../../vite.config.ts):

```ts
const bffPort = loadEnv(mode, process.cwd(), '').BFF_PORT ?? '8787'
server: { proxy: { '/api': `http://localhost:${bffPort}` } }
```

**Why**

- The browser only calls `/api/...` on its **own origin** (`localhost:3000`). Vite forwards it to `localhost:8787`.
- Same-origin = no CORS setup, and the same code works in production behind one domain.
- `loadEnv(..., '')` with an empty prefix reads **all** keys from `.env` — fine here because `vite.config.ts` runs in
  Node, not in the browser.

### 18. `.env.example`

**How** — documents every variable with safe defaults:

```
NODE_ENV=development
BFF_PORT=8787
# Client (VITE_* is bundled into the browser — public values only)
```

**Why:** `.env` is git-ignored, so `.env.example` is how others (and future me) know what to set.

---

## Part F — The client app

### 19. `src/shared/config/env.ts` — validated client config

**How:** same pattern as the server, but reads `import.meta.env`. Only `MODE` and `DEV` for now.

**Why:** anything starting with `VITE_` is **inlined into the JS bundle** — anyone can read it in DevTools. This file is
the single, validated place where client config is read. No `VITE_*` variables are needed yet.

### 20. Tailwind setup

**How**

- Added `tailwindcss()` to `plugins` in `vite.config.ts`.
- [src/index.css](../../src/index.css) replaced with:
  ```css
  @import 'tailwindcss';
  @layer base {
    :root { color-scheme: light dark; }
    body { @apply min-h-dvh bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100; }
  }
  ```

**Why:** Tailwind v4 needs no `tailwind.config.js` — one `@import`. `color-scheme` makes native controls and
scrollbars follow dark mode. Use **logical** classes (`ms-`, `pe-`, `start-`) instead of `ml-`, `pr-`, `left-` so the
layout mirrors automatically for Arabic.

### 21. `src/main.tsx` — no non-null `!`

**How**

```ts
const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in index.html')
```

**Why:** the template used `getElementById('root')!`. The `!` silences TypeScript; an explicit check gives a clear error.

### 22. App shell: providers, router, layout

**Files** in `src/app/`:

- [queryClient.ts](../../src/app/queryClient.ts) — creates the TanStack `QueryClient` with defaults
  (`refetchOnWindowFocus: false`, `retry: 1`).
- [App.tsx](../../src/app/App.tsx):
  ```tsx
  const [queryClient] = useState(createQueryClient)
  ```
  **Why `useState`?** Creates the client **once** per App instance (lazy initialiser). Not at module level, so tests
  don't share a cache.
- [router.tsx](../../src/app/router.tsx) — `createBrowserRouter` with a root layout and the home page loaded lazily:
  ```tsx
  lazy: async () => ({ Component: (await import('./HomePage.tsx')).default })
  ```
  **Why the router's `lazy` instead of `React.lazy`?** Both split the page into its own JS chunk. ESLint's
  react-refresh rule complained about `React.lazy` in a non-component file; the router's `lazy` also starts loading
  *before* render. `React.lazy` stays planned for the map chunk.
- [RootLayout.tsx](../../src/app/RootLayout.tsx) — header, `<main>`, `<Outlet />`, and a **skip link**:
  - "Skip to content" is visually hidden until focused with Tab (WCAG 2.4.1 Bypass Blocks).
  - `<main id="main" tabIndex={-1}>` so focus can land on it.
  - Uses `focus:start-2` (logical, RTL-ready) instead of `left-2`.
- [HomePage.tsx](../../src/app/HomePage.tsx) — placeholder page with an `<h1>`.
- [ApiStatus.tsx](../../src/app/ApiStatus.tsx) — smoke test of client → proxy → BFF:
  ```ts
  queryFn: ({ signal }) => fetchHealth(signal)       // signal cancels the request if no longer needed
  return HealthResponse.parse(await res.json())      // validate at the boundary
  ```
  Rendered inside `<p role="status">` so screen readers announce changes ("Online" / "Unavailable").

### 23. Folder skeleton

**How:** created `src/features/traffic/`, `src/map/`, `src/shared/{ui,units,hooks,config}/`, with an empty
`.gitkeep` file in each empty folder.

**Why `.gitkeep`?** Git doesn't track empty folders. It's just a convention name.

**Rules:** each feature exposes a public `index.ts`; features never import each other (shared code goes in `shared/`).

---

## Part G — Testing

### 24. Vitest config

**How** — `test` block in `vite.config.ts` (that's why `defineConfig` is imported from `vitest/config`):

```ts
test: {
  environment: 'jsdom',
  setupFiles: ['./src/test/setup.ts'],
  include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
  css: false,
}
```

**Why:** reuses Vite's aliases/plugins, so tests resolve `@common` exactly like the app.

### 25. Test setup + MSW

**Files** in `src/test/`:

- [msw/handlers.ts](../../src/test/msw/handlers.ts) — default fake `GET */api/health` → `{ status: 'ok', ... }`.
- [msw/server.ts](../../src/test/msw/server.ts) — `setupServer(...handlers)` (Node version of MSW).
- [setup.ts](../../src/test/setup.ts):
  ```ts
  import '@testing-library/jest-dom/vitest'
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  afterEach(() => { cleanup(); server.resetHandlers() })
  afterAll(() => server.close())
  ```
  - `onUnhandledFrame: 'error'` → a test that calls an un-mocked URL **fails** instead of hitting the real network.
    (MSW v3 renamed this from `onUnhandledRequest` — TypeScript caught it.)
  - `resetHandlers()` → per-test overrides (`server.use(...)`) don't leak into the next test.
- [render.tsx](../../src/test/render.tsx) — `renderWithQuery(ui)`: renders inside a fresh `QueryClient` with
  `retry: false`, so error tests fail fast and tests don't share cache.

**Why MSW instead of mocking `fetch`?** The component's real `fetch` code runs; only the network is faked.

### 26. The tests

- [ApiStatus.test.tsx](../../src/app/ApiStatus.test.tsx) — 3 cases: success → "Online"; HTTP 503 → "Unavailable";
  wrong body shape → "Unavailable" (proves zod validation works).
  - Uses `findByText` (async, waits) because the data arrives later.
  - Queries by role/text like a user, not by CSS class.
- [server/app.test.ts](../../server/app.test.ts) — first line `// @vitest-environment node` (server code doesn't need
  a DOM). Checks `/api/health` matches the contract and unknown routes return a 404 `ApiError`.

---

## Part H — Tooling and CI

### 27. ESLint: browser vs Node

**How** — [eslint.config.js](../../eslint.config.js) now has two blocks:

- `src/**` → browser globals + React Hooks + react-refresh rules.
- `server/**`, `common/**`, `*.config.*` → Node globals, no React rules.

**Why:** using `process` in browser code (or `window` on the server) should be flagged.

### 28. `package.json` scripts

```json
"engines": { "node": ">=22" },
"dev": "concurrently --kill-others-on-fail --names web,bff ... \"npm:dev:web\" \"npm:dev:bff\"",
"dev:web": "vite",
"dev:bff": "tsx watch --env-file-if-exists=.env server/index.ts",
"start:bff": "tsx --env-file-if-exists=.env server/index.ts",
"build": "tsc -b && vite build",
"typecheck": "tsc -b",
"lint": "eslint .",
"test": "vitest run",
"test:watch": "vitest",
```

**Why**

- `--kill-others-on-fail`: if one server crashes, stop the other too (no half-running setup).
- `tsx watch`: restarts the BFF when server files change.
- `--env-file-if-exists=.env`: Node 22+ built-in `.env` loading — no `dotenv` package needed.
- `vitest run` (one run, for CI) vs `vitest` (watch, for development).
- `engines`: documents the minimum Node version (needed for `--env-file-if-exists`).

### 29. GitHub Actions CI

**How** — [.github/workflows/ci.yml](../../.github/workflows/ci.yml):

```yaml
on: { push: { branches: [main, development] }, pull_request: }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }
permissions: { contents: read }
steps: checkout → setup-node (Node 24, npm cache) → npm ci → typecheck → lint → test → build
```

**Why**

- `npm ci` installs exactly what's in `package-lock.json` (reproducible), unlike `npm install`.
- `concurrency` cancels an old run when you push again — saves CI minutes.
- `permissions: contents: read` — least privilege for the workflow token.
- Order = cheapest/fastest failure first.

---

## Part I — Verify and document

### 30. Run every check

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Then open http://localhost:3000 → page shows **"API: Online"**, and http://localhost:3000/api/health returns JSON.

**Lesson learned:** `npm run dev` failed with "Port 3000 is already in use" — an older `vite` was still running from
before. `strictPort: true` makes Vite fail loudly instead of silently moving to 3001 (which would break the proxy
assumption). Fix: stop the old process (Ctrl+C in its terminal).

**Build result (baseline for performance work):** entry JS ≈ 107 kB gzipped, home page chunk ≈ 24 kB gzipped.

### 31. README

- [README.md](../../README.md) — stack table, getting started, scripts, folder layout, env rules, roadmap.

### 32. Commit (my step)

```bash
git add -A
git commit -m "chore: M0 foundation (BFF, contracts, env validation, tests, CI)"
```

---

## Concepts to revise (quick list)

- Server state vs UI state (TanStack Query vs Zustand)
- Runtime validation vs compile-time types (zod + `z.infer`)
- BFF pattern, same-origin `/api`, Vite dev proxy
- `VITE_*` = public; secrets only on the server
- TypeScript project references and strict flags
- tsconfig `paths` vs bundler alias
- MSW: mock the network, not `fetch`
- Code splitting per route
- a11y: `lang`, skip link, `role="status"`, logical CSS properties
- CI: `npm ci`, concurrency, least-privilege permissions
