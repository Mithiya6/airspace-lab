import type { Aircraft } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'
import { FigureStrip } from '../../shared/ui/FigureStrip.tsx'
import { altitudeBand } from './altitude.ts'
import { countByState } from './counts.ts'
import { aircraftLabel, formatAltitude, formatClock } from './format.ts'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

// A short list stays readable however busy the view; the map shows the rest.
const MAX_WATCH = 5

type TrafficSummaryProps = Readonly<{
  // The visible map area; null means the whole region.
  view: Bounds | null
  // Why an aircraft is worth watching beyond its height, e.g. "in OAK Class C". Passed in by the dashboard,
  // so traffic never imports the airspace feature.
  reasonFor?: (aircraft: Aircraft) => string | null
}>

function isInView([lng, lat]: [number, number], view: Bounds | null): boolean {
  if (!view) return true
  const [[west, south], [east, north]] = view
  return lng >= west && lng <= east && lat >= south && lat <= north
}

function trend(a: Aircraft): string {
  if (a.verticalRateMps === null || a.verticalRateMps === 0) return 'level'
  return a.verticalRateMps < 0 ? 'descending' : 'climbing'
}

export function TrafficSummary({ view, reasonFor }: TrafficSummaryProps) {
  const { data, isPending, isError } = useTraffic()
  const select = useAircraftSelection((s) => s.select)

  if (isPending) return <p className="text-fg-muted">Loading traffic…</p>
  if (isError && !data) return <p className="text-danger">Traffic unavailable</p>

  const inView = data.aircraft.filter((a) => isInView(a.position, view))
  // Each aircraft lands in exactly one bucket, read from its own fields, so the three always add up to
  // "In view". An airborne aircraft with no altitude is its own bucket, never counted as on the ground.
  const { onGround, airborne, noAltitude } = countByState(inView)
  const low = inView
    .filter((a) => altitudeBand(a) === 'low')
    .sort((a, b) => (a.altitudeM ?? 0) - (b.altitudeM ?? 0))
  const watch = low.slice(0, MAX_WATCH)

  const counts = [
    ['In view', inView.length],
    ['Airborne', airborne],
    ['On ground', onGround],
  ] as const

  return (
    <div className="flex flex-col gap-4">
      {/* Honest about the feed: ADS-B is manned traffic (drones under Part 107 don't broadcast it), and its
          altitude is pressure altitude, close to sea level, not height above the ground. */}
      <div className="flex flex-col gap-1">
        <p className="text-fg-muted">
          <span className="font-semibold text-fg">{low.length}</span> aircraft below 1,000 ft MSL
        </p>
        <p className="text-xs text-fg-faint">
          ADS-B traffic, mostly manned. Small drones don't broadcast it, and heights are above sea level, not the
          ground.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <FigureStrip figures={counts.map(([label, value]) => ({ label, value }))} />
        <p className="text-xs text-fg-faint">
          {noAltitude > 0 && `${noAltitude} airborne with no altitude reported. `}
          Updated {formatClock(data.time)}. Positions older than 60 s are dropped.
        </p>
      </div>

      <section aria-labelledby="watch-heading" className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between">
          <h3 id="watch-heading" className="text-sm font-semibold">
            Watch
          </h3>
          <span className="text-xs text-fg-faint">below 1,000 ft MSL, lowest first</span>
        </div>
        {watch.length === 0 ? (
          <p className="rounded-control border border-dashed border-line px-3 py-2.5 text-fg-muted">
            No aircraft below 1,000 ft MSL in view.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {watch.map((a) => {
              const reason = reasonFor?.(a)
              return (
                <li key={a.icao24}>
                  <button
                    type="button"
                    onClick={() => select(a.icao24)}
                    className="-mx-2 grid min-h-11 w-[calc(100%+1rem)] cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2 py-1 text-start hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-xs font-medium text-fg">{aircraftLabel(a)}</span>
                      <span className="truncate text-xs text-fg-muted">
                        {a.typeCode ?? 'Unknown type'} · {trend(a)}
                        {reason && ` · ${reason}`}
                      </span>
                    </span>
                    <span>{formatAltitude(a)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {low.length > watch.length && (
          <p className="text-xs text-fg-faint">
            and {low.length - watch.length} more. Zoom in to narrow the view.
          </p>
        )}
      </section>
    </div>
  )
}
