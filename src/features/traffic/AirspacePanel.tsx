import type { Aircraft } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'
import { altitudeBand } from './altitude.ts'
import { aircraftLabel, formatAltitude } from './format.ts'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

// A short list stays readable however busy the view; the map shows the rest.
const MAX_WATCH = 5

type AirspacePanelProps = Readonly<{
  // The visible map area; null means the whole region.
  view: Bounds | null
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

export function AirspacePanel({ view }: AirspacePanelProps) {
  const { data, isPending, isError } = useTraffic()
  const select = useAircraftSelection((s) => s.select)

  if (isPending) return <p className="text-fg-muted">Loading traffic…</p>
  if (isError && !data) return <p className="text-danger">Traffic unavailable</p>

  const inView = data.aircraft.filter((a) => isInView(a.position, view))
  const airborne = inView.filter((a) => altitudeBand(a) !== 'ground')
  const low = airborne
    .filter((a) => altitudeBand(a) === 'low')
    .sort((a, b) => (a.altitudeM ?? 0) - (b.altitudeM ?? 0))
  const watch = low.slice(0, MAX_WATCH)

  const counts = [
    ['In view', inView.length],
    ['Airborne', airborne.length],
    ['On ground', inView.length - airborne.length],
  ] as const

  return (
    <div className="flex flex-col gap-4">
      <p className="text-fg-muted">
        <span className="font-mono text-fg">{low.length}</span> below 1,000 ft, where drones fly
      </p>

      <dl className="m-0 grid grid-cols-3 rounded-control bg-canvas">
        {counts.map(([label, value], i) => (
          <div key={label} className={`px-3 py-2 ${i > 0 ? 'border-s border-line' : ''}`}>
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="m-0 font-mono text-base tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="watch-heading" className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between">
          <h3 id="watch-heading" className="text-sm font-semibold">
            Watch
          </h3>
          <span className="text-xs text-fg-muted">below 1,000 ft, lowest first</span>
        </div>
        {watch.length === 0 ? (
          <p className="rounded-control border border-dashed border-line px-3 py-2.5 text-fg-muted">
            No aircraft below 1,000 ft in view.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {watch.map((a) => (
              <li key={a.icao24}>
                <button
                  type="button"
                  onClick={() => select(a.icao24)}
                  className="grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2.5 py-1.5 text-start hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-mono font-semibold">{aircraftLabel(a)}</span>
                    <span className="truncate text-xs text-fg-muted">
                      {a.typeCode ?? 'Unknown type'} · {trend(a)}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">{formatAltitude(a)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {low.length > watch.length && (
          <p className="px-2.5 text-xs text-fg-muted">
            and <span className="font-mono">{low.length - watch.length}</span> more. Zoom in to narrow the view.
          </p>
        )}
      </section>
    </div>
  )
}
