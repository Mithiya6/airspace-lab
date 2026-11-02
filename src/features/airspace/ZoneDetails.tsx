import { zonesOver } from '@common/airspaceQuery.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import { useMemo } from 'react'
import { cn } from '../../shared/ui/cn.ts'
import { FactList } from '../../shared/ui/FactList.tsx'
import { FigureStrip } from '../../shared/ui/FigureStrip.tsx'
import { formatCeiling, formatHours, formatLimit, zoneLabel, zoneName } from './format.ts'
import { CLASS_STYLE } from './style.ts'
import { useAirspace } from './useAirspace.ts'
import { useSelectedZone } from './useSelectedZone.ts'
import { useZoneSelection } from './zoneSelectionStore.ts'

const coordinate = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })

export function ZoneDetails() {
  const zone = useSelectedZone()
  const selectedId = useZoneSelection((s) => s.selectedId)
  const point = useZoneSelection((s) => s.point)
  const { data } = useAirspace()
  const stack = useMemo(() => (point && data ? zonesOver(data.zones, point) : []), [point, data])

  return (
    <div className="flex flex-col gap-4">
      {point && stack.length > 0 && (
        <ZoneStack
          stack={stack}
          selectedId={zone?.id ?? null}
          caption={`${coordinate.format(point[1])}, ${coordinate.format(point[0])}`}
        />
      )}
      {point && data && stack.length === 0 && <p className="text-fg-muted">No Class B, C or D over this point.</p>}
      {zone ? (
        <ZoneFacts zone={zone} titled={point !== null} />
      ) : (
        // A place with no zone picked is normal; only a picked zone that has vanished is worth saying.
        selectedId !== null && <p className="text-fg-muted">This zone is not in the current airspace data.</p>
      )}
    </div>
  )
}

// The answer to "what is over this spot?": deck.gl reports only the top polygon, so the stack is
// computed from the point instead. Which zone applies to someone there depends on their altitude.
function ZoneStack({ stack, selectedId, caption }: Readonly<{ stack: AirspaceZone[]; selectedId: string | null; caption: string }>) {
  const selectInStack = useZoneSelection((s) => s.selectInStack)

  return (
    <section aria-labelledby="stack-heading" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="stack-heading" className="text-sm font-semibold">
          {stack.length === 1 ? '1 zone over this point' : `${stack.length} zones over this point`}
        </h3>
        <span className="text-xs text-fg-faint">ground up</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {stack.map((z) => {
          const { hex, dashed } = CLASS_STYLE[z.airspaceClass]
          const isSelected = z.id === selectedId
          return (
            <li key={z.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectInStack(z.id)}
                className={cn(
                  '-mx-2 grid min-h-11 w-[calc(100%+1rem)] cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-control px-2 py-1 text-start hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus',
                  isSelected && 'bg-raised',
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-0 w-4 border-t-2"
                  style={{ borderColor: hex, borderTopStyle: dashed ? 'dashed' : 'solid' }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{zoneLabel(z)}</span>
                  <span className="truncate text-xs text-fg-muted">
                    {formatLimit(z.floor)} – {formatCeiling(z.ceiling)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-fg-faint">{caption}. Which zone applies depends on altitude.</p>
    </section>
  )
}

function ZoneFacts({ zone, titled }: Readonly<{ zone: AirspaceZone; titled: boolean }>) {
  return (
    <div className={cn('flex flex-col gap-4', titled && 'border-t border-line pt-4')}>
      <div className="flex flex-col gap-0.5">
        {titled && <h3 className="text-sm font-semibold">{zoneLabel(zone)}</h3>}
        <p className="text-xs text-fg-muted">{zoneName(zone)}</p>
      </div>

      <FigureStrip
        figures={[
          { label: 'Floor', value: formatLimit(zone.floor) },
          { label: 'Ceiling', value: formatCeiling(zone.ceiling) },
        ]}
      />

      <FactList
        facts={[
          { label: 'Class', value: CLASS_STYLE[zone.airspaceClass].label },
          { label: 'Hours', value: formatHours(zone.hours) },
        ]}
      />

      <p className="m-0 text-xs text-fg-faint">
        Limits from FAA charts. Heights are above mean sea level (MSL) unless they start at the surface.
      </p>
    </div>
  )
}
