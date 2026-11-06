import { zonesOver } from '@common/airspaceQuery.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import { useMemo } from 'react'
import { cn } from '../../shared/ui/cn.ts'
import { FactList } from '../../shared/ui/FactList.tsx'
import { formatCeiling, formatHours, formatLimit, zoneLabel, zoneName } from './format.ts'
import { CLASS_STYLE } from './style.ts'
import { useAirspace } from './useAirspace.ts'
import { useSelectedZone } from './useSelectedZone.ts'
import { useZoneSelection } from './zoneSelectionStore.ts'

export function ZoneDetails() {
  const zone = useSelectedZone()
  const selectedId = useZoneSelection((s) => s.selectedId)
  const point = useZoneSelection((s) => s.point)
  const { data } = useAirspace()
  const stack = useMemo(() => (point && data ? zonesOver(data.zones, point) : []), [point, data])
  const displayed = zone ?? stack[0]

  return (
    <div className="flex flex-col gap-3">
      {stack.length > 1 && <ZoneStack stack={stack} selectedId={displayed?.id ?? null} />}
      {point && data && stack.length === 0 && <p className="m-0 text-fg-muted">No Class B, C or D over this point.</p>}
      {displayed ? (
        <ZoneFacts zone={displayed} showIdent={point !== null} />
      ) : (
        selectedId !== null && <p className="m-0 text-fg-muted">This zone is not in the current airspace data.</p>
      )}
    </div>
  )
}

function ZoneStack({ stack, selectedId }: Readonly<{ stack: AirspaceZone[]; selectedId: string | null }>) {
  const selectInStack = useZoneSelection((s) => s.selectInStack)

  return (
    <ul className="m-0 flex list-none flex-col p-0" aria-label={`${String(stack.length)} zones over this point`}>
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
  )
}

function ZoneFacts({ zone, showIdent }: Readonly<{ zone: AirspaceZone; showIdent: boolean }>) {
  return (
    <FactList
      facts={[
        ...(showIdent ? [{ label: 'Airspace', value: zoneLabel(zone) }] : []),
        { label: 'Name', value: zoneName(zone) },
        { label: 'Floor', value: formatLimit(zone.floor) },
        { label: 'Ceiling', value: formatCeiling(zone.ceiling) },
        { label: 'Hours', value: formatHours(zone.hours) },
      ]}
    />
  )
}

