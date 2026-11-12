# Night Ops — design tokens

The visual direction for Airspace Lab: a dark operations-room UI where aircraft, airspace and selection
colours carry the information and the chrome stays quiet.

**2026-11 restyle:** the grounds moved from navy to true neutral darks, so the map's colours (aircraft by
altitude, airspace by class) are the only colour on screen. Navy grounds read as a generated-dashboard default.

- **Theme name:** `night` (default). Later themes (e.g. `contrast`) override the same token names.
- **Colour scheme:** dark only (`color-scheme: dark`).
- **Contrast target:** WCAG 2.2 AA — text ≥ 4.5:1, large text and UI parts needed to identify a control or
  state ≥ 3:1 (SC 1.4.3, 1.4.11). Ratios below were calculated, not estimated.

## 1. Colour tokens (CSS / Tailwind)

Tailwind v4 turns `--color-<name>` into utilities: `bg-<name>`, `text-<name>`, `border-<name>`, `ring-<name>`, …

### Surfaces

| Token | Value | Use | Example utility |
| --- | --- | --- | --- |
| `--color-canvas` | `#0c0c0f` | App background, map water | `bg-canvas` |
| `--color-surface` | `#121214` | Floating panels, search, toolbar | `bg-surface` |
| `--color-raised` | `#1b1b1f` | Hover, pressed tool, wells inside panels | `bg-raised` |
| `--color-header` | `#121214` | Same as surface since the header became a floating bar | `bg-header` |

### Text

| Token | Value | On `surface` | Use |
| --- | --- | --- | --- |
| `--color-fg` | `#f4f4f5` | 17.0:1 | Primary text |
| `--color-fg-muted` | `#a3a4aa` | 7.5:1 | Labels, secondary values |
| `--color-fg-faint` | `#8a8c92` | 5.5:1 | Notes, section meta, map credits |

> Don't add a dimmer text colour. `fg-muted` is the floor for any text, even 11 px attribution.

### Lines and controls

| Token | Value | On `surface` | Use |
| --- | --- | --- | --- |
| `--color-line` | `#26262b` | 1.2:1 | **Decorative** dividers only (panel edges, list separators) |
| `--color-control` | `#6b6b73` | 3.5:1 | Borders of inputs/buttons, switch track when **off** — must meet 3:1 |

> Why two? A divider is decoration (no contrast rule). An input's border is how you *find* the input,
> so it falls under SC 1.4.11 (3:1).

### Accent and states

| Token | Value | Contrast | Use |
| --- | --- | --- | --- |
| `--color-accent` | `#38bdf8` | 8.7:1 on surface | Active tab underline, switch **on**, links, primary button |
| `--color-accent-hover` | `#7dd3fc` | — | Hover of accent elements |
| `--color-on-accent` | `#04121f` | 8.8:1 on accent | Text/icon/knob **on** an accent background |
| `--color-accent-soft` | `#10283a` | — | Chip / selected-row background |
| `--color-accent-soft-fg` | `#bae6fd` | 11.4:1 on accent-soft | Text on `accent-soft` |
| `--color-focus` | `#7dd3fc` | 11.2:1 on surface | Focus ring (`focus-visible:ring-2 ring-focus`) |
| `--color-live` | `#4ade80` | 10.7:1 on surface | "Live" dot, API online |
| `--color-danger` | `#f87171` | 6.8:1 on surface | Errors, API unavailable |
| `--color-warn-bg` | `#2a2416` | — | "Not for operational use", "Demo data" background |
| `--color-warn-fg` | `#d9a441` | 6.9:1 on warn-bg | Text on `warn-bg` |
| `--color-warn-line` | `#4a3c1a` | — | Border of warning badges |

**Switch rule (from the contrast check):** the knob is `on-accent` (dark) when on, `fg` (light) when off.
A white knob on the cyan track is only 2.1:1 and fails 1.4.11. Off track = `control` (knob on it: 4.8:1).

## 2. Map palette (TypeScript, not CSS)

MapLibre and deck.gl draw on a WebGL canvas, so they can't use Tailwind classes. deck.gl wants RGBA arrays.
Keep these in **one TypeScript module** (e.g. `src/map/palette.ts`), exported as constants.

| Name | Hex | Contrast on map land `#0f1b2d` | Use |
| --- | --- | --- | --- |
| `aircraft` | `#facc15` | 11.3:1 | Aircraft icon fill (plane silhouette with drop shadow) |
| `aircraftOutline` | `#0b1220` | — | 1.5 px outline so icons read over bright features |
| `classB` | `#60a5fa` | 6.8:1 | Class B outline; fill at 6 % alpha |
| `classCD` | `#e879f9` | 7.0:1 | Class C / D outline; fill at 5 % alpha |
| `tfr` | `#f87171` | 6.3:1 | TFR outline + hatched fill |
| `airport` | `#e2e8f0` | 13.4:1 | Airport / heliport / seaplane dots (filled for airports, ring for heliports) |
| `airportLabel` | `#f8fafc` | 15.1:1 | Ident labels when zoomed in |
| `selection` | `#38bdf8` | 8.1:1 | Selected aircraft (drawn larger, in cyan) and other selected features — stands apart from yellow aircraft |
| `uasCeiling0` | `#f87171` @ 20 % | — | UAS grid cell, 0 ft |
| `uasCeiling100` | `#fbbf24` @ 14 % | — | UAS grid cell, 100 ft |
| `uasCeiling200plus` | `#facc15` @ 7 % | — | UAS grid cell, 200 ft and above |
| `uasLabel` | `#fde68a` | 13.9:1 | Ceiling numbers in grid cells |

**Never colour alone:** Class B is dashed/solid by shelf, TFRs are hatched, the selection is a thick ring,
and UAS cells always show their number. Colour-blind users still get every meaning (SC 1.4.1).

**Basemap:** land/water colours come from the map **style**, not from these tokens. Use a dark vector style
(check OpenFreeMap's style list for a dark one), then adjust land/water in the style JSON if aircraft
don't stand out.

## 3. Typography

| Token | Value | Use |
| --- | --- | --- |
| `--font-sans` | `"Public Sans", system-ui, sans-serif` | All UI text and every figure |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | Identifiers only: callsigns, ICAO hex, registration, the map's data tag |

**2026-11 restyle ("data terminal"):** one grotesk for words and figures, the mono kept for codes.

- App type, not display type: body **13 px** (`text-sm`), meta and labels **12 px** (`text-xs`), headline
  figures **18 px / 500** (`text-figure`). Panel titles 13 px semibold. Nothing larger.
- Section titles in sentence case, 13 px semibold; their note on the right in 12 px `fg-faint`. No uppercase.
- `tabular-nums` is set on `body`, so every changing number keeps its width.
- Headline figures sit in one strip (`FigureStrip`): rules above and below, 1px dividers, no fill.
- The one accent move: an open toolbar item gets a 1px `accent` line as wide as its content. Switches are
  neutral (on = `fg`), not accent.
- Load only weights 400 / 500 / 600 of Public Sans and 500 of JetBrains Mono (bundle/LCP budget), self-hosted
  with Fontsource for privacy and one origin.

## 4. Shape, depth, motion

| Token | Value | Use |
| --- | --- | --- |
| `--radius-control` | `6px` | Inputs, buttons, zoom group |
| `--radius-panel` | `8px` | Floating panels, the search popover |
| (Tailwind) `rounded-full` | — | Chips, switches, status dots |

- **Depth:** dark UIs read depth from **borders and surface steps**, not shadows. No shadows except on
  floating map controls.
- **Motion:** 150 ms ease-out for hover/press; drawer slide 200 ms. Wrap all transitions in
  `motion-safe:` so `prefers-reduced-motion` users get none.

## 5. Layout tokens

Plain CSS variables (not colours), used with Tailwind v4's `w-(--name)` syntax.

| Variable | Value | Use |
| --- | --- | --- |
| `--header-h` | `3.5rem` (56 px) | Header row |
| `--statusbar-h` | `2rem` (32 px) | Status bar row |
| `--panel-start-w` | `18.75rem` (300 px) | Layers / Traffic panel |
| `--panel-end-w` | `21.25rem` (340 px) | Details panel |
| Touch targets | ≥ 44 × 44 px | Zoom buttons, close buttons, switches' hit area (SC 2.5.8 needs 24 px; 44 is comfortable) |

## 6. How themes work

Tailwind v4's `@theme` writes every token as a CSS variable on `:root`, and every utility reads the
variable (`bg-surface` → `background-color: var(--color-surface)`). So a second theme is just new values
for the same names:

```css
[data-theme="light"] {
  color-scheme: light;
  --color-surface: #ffffff;
  --color-fg: #0f172a;
  /* … */
}
```

No component changes. That's the reason to name tokens by **role** (`surface`, `fg-muted`) and never by
colour (`navy-900`, `slate-400`).

## 7. Light theme (`data-theme="light"`) — same names, new values

Based on the Daylight direction. Ratios calculated the same way.

| Token | Light value | Contrast |
| --- | --- | --- |
| `canvas` | `#f8fafc` | — |
| `surface` | `#ffffff` | — |
| `raised` | `#f8fafc` | — |
| `header` | `#ffffff` | — |
| `fg` | `#0f172a` | 17.9:1 on surface |
| `fg-muted` | `#475569` | 7.6:1 on surface |
| `line` | `#e2e8f0` | decorative |
| `control` | `#64748b` | 4.8:1 on surface |
| `accent` | `#0369a1` | 5.9:1 on surface |
| `accent-hover` | `#075985` | — |
| `on-accent` | `#ffffff` | 5.9:1 on accent |
| `accent-soft` | `#e0f2fe` | — |
| `accent-soft-fg` | `#075985` | 6.6:1 on accent-soft |
| `focus` | `#0369a1` | 5.9:1 on surface |
| `live` | `#15803d` | 5.0:1 on surface |
| `danger` | `#b91c1c` | 6.5:1 on surface |
| `warn-bg` / `warn-fg` / `warn-line` | `#fef3c7` / `#78350f` / `#fcd34d` | 8.2:1 |

Switch knob in light: white on both tracks (on: 5.9:1, off: 4.8:1) — the dark-knob rule is Night-only.

**Map palette, light** (on land `#eef1ea`): aircraft `#0f172a` (15.7:1), halo `#ffffff`, classB `#1d4ed8`
(5.9:1), classCD `#a21caf` (5.5:1), tfr `#dc2626` (4.2:1), airport `#334155` (7.4:1), airportLabel `#0f172a`
(15.7:1), selection `#c2410c` (4.5:1 — `#ea580c` was only 3.1:1), uasLabel `#78350f` (8.0:1). The basemap
switches to a light style (e.g. OpenFreeMap `positron`).

## 8. Theme switching rules

- **Three choices:** Dark (default), Light, System (follows `prefers-color-scheme`).
- **Where the choice lives:** `<html data-theme="…">`, persisted in `localStorage` (wrapped in try/catch).
- **No flash of the wrong theme:** a tiny inline script in `index.html` sets `data-theme` *before* React
  loads. Doing it in a `useEffect` paints one dark frame first.
- **Map:** the basemap style and the deck.gl palette must change too — they don't read CSS variables.
- **Accessible control:** a labelled radio group or menu ("Theme: Dark / Light / System"), not an
  unlabelled icon toggle.
