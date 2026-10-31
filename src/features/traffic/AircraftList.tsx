import type { Aircraft } from '@common/aircraft.ts'
import { useId, useMemo, useState } from 'react'
import { cn } from '../../shared/ui/cn.ts'
import { aircraftLabel, formatAltitude } from './format.ts'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

function identityRank(a: Aircraft): number {
  if (a.callsign) return 0
  return a.registration ? 1 : 2
}

function byIdentity(a: Aircraft, b: Aircraft): number {
  return identityRank(a) - identityRank(b) || aircraftLabel(a).localeCompare(aircraftLabel(b))
}

function matches(a: Aircraft, query: string): boolean {
  return [a.callsign, a.registration, a.typeCode, a.icao24].some((field) => field?.toLowerCase().includes(query))
}

export function AircraftList() {
  const { data, isPending, isError } = useTraffic()
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const [query, setQuery] = useState('')
  const searchId = useId()

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.aircraft ?? [])
      .filter((a) => !q || matches(a, q))
      .sort(byIdentity)
  }, [data, query])

  if (isPending) return <p className="text-fg-muted">Loading traffic…</p>
  if (isError && !data) return <p className="text-danger">Traffic unavailable</p>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={searchId} className="text-xs text-fg-muted">
          Search callsign, registration or type
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-11 rounded-control border border-control bg-canvas px-3 text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
      </div>

      <p className="text-xs text-fg-muted">
        {visible.length === data.aircraft.length
          ? `${data.aircraft.length} aircraft`
          : `${visible.length} of ${data.aircraft.length} aircraft`}
      </p>

      {visible.length === 0 ? (
        <p className="text-fg-muted">No aircraft match “{query.trim()}”.</p>
      ) : (
        <ul aria-label="Aircraft" className="flex flex-col gap-1">
          {visible.map((a) => {
            const isSelected = a.icao24 === selectedId
            return (
              <li key={a.icao24}>
                <button
                  type="button"
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => select(a.icao24)}
                  className={cn(
                    'grid min-h-11 w-full grid-cols-[1fr_auto] items-center gap-x-3 rounded-control px-3 py-1 text-start',
                    'hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    isSelected && 'bg-accent-soft text-accent-soft-fg hover:bg-accent-soft',
                  )}
                >
                  <span className="font-mono font-medium">{aircraftLabel(a)}</span>
                  <span className={cn('text-xs', !isSelected && 'text-fg-muted')}>{formatAltitude(a) ?? '—'}</span>
                  <span className={cn('text-xs', !isSelected && 'text-fg-muted')}>{a.typeCode ?? 'Unknown type'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
