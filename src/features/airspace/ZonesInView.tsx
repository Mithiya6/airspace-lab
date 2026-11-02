import type { Bounds } from '@common/geo.ts'
import { useMemo } from 'react'
import { formatLimit, zoneLabel } from './format.ts'
import { CLASS_STYLE } from './style.ts'
import { useAirspace } from './useAirspace.ts'
import { useZoneSelection } from './zoneSelectionStore.ts'
import { type ZoneGroup, groupZonesInView } from './groupZones.ts'

type ZonesInViewProps = Readonly<{
  // The visible map area; null means the whole region.
  view: Bounds | null
}>

// The group's full height range. The "not including" detail of a ceiling is shown in Details, not here.
function range({ primary, zones }: ZoneGroup): string {
  const top = zones.reduce((highest, zone) => (zone.ceiling.altitudeM > highest.ceiling.altitudeM ? zone : highest), primary)
  return `${formatLimit(primary.floor)} – ${formatLimit(top.ceiling)}`
}

// The keyboard and screen-reader way to reach zones: polygons on the map cannot take focus.
export function ZonesInView({ view }: ZonesInViewProps) {
  const { data, isPending, isError } = useAirspace()
  const select = useZoneSelection((s) => s.select)
  const groups = useMemo(() => (data ? groupZonesInView(data.zones, view) : []), [data, view])

  return (
    <section aria-labelledby="zones-heading" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between">
        <h3 id="zones-heading" className="text-sm font-semibold">
          Controlled airspace
        </h3>
        <span className="text-xs text-fg-faint">in view, Class B first</span>
      </div>

      {isPending ? (
        <p className="text-fg-muted">Loading airspace…</p>
      ) : isError ? (
        <p className="text-danger">Airspace unavailable</p>
      ) : groups.length === 0 ? (
        <p className="rounded-control border border-dashed border-line px-3 py-2.5 text-fg-muted">
          No Class B, C or D airspace in view.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {groups.map((group) => {
            const { hex, dashed } = CLASS_STYLE[group.airspaceClass]
            return (
              <li key={group.key}>
                <button
                  type="button"
                  onClick={() => select(group.primary.id)}
                  className="-mx-2 grid min-h-11 w-[calc(100%+1rem)] cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-control px-2 py-1 text-start hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <span
                    aria-hidden="true"
                    className="h-0 w-4 border-t-2"
                    style={{ borderColor: hex, borderTopStyle: dashed ? 'dashed' : 'solid' }}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{zoneLabel(group.primary)}</span>
                    <span className="truncate text-xs text-fg-muted">
                      {range(group)}
                      {group.primary.hours === 'part-time' && ' · part-time'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
