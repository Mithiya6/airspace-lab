import type { Airport } from '@common/airports.ts'
import type { Aircraft } from '@common/aircraft.ts'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { ComboBox, Input, Label, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import { useAirportSelection } from '../../features/airports/airportSelectionStore.ts'
import { airportLabel } from '../../features/airports/format.ts'
import { useAirports } from '../../features/airports/useAirports.ts'
import { aircraftLabel, formatAltitude } from '../../features/traffic/format.ts'
import { SEARCH_INPUT_CLASS, SearchIcon } from '../../features/traffic/searchField.tsx'
import { useAircraftSelection } from '../../features/traffic/selectionStore.ts'
import { useTraffic } from '../../features/traffic/useTraffic.ts'

const MAX_RESULTS = 6
const PLACEHOLDER = 'Search aircraft or airports'
// Phone toolbar is tight; keep the full accessible name on the Label.
const PLACEHOLDER_PHONE = 'Search…'
const PHONE_MQ = '(max-width: 639px)'

function phoneMq(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_MQ) : null
}

function subscribePhone(onChange: () => void) {
  const mq = phoneMq()
  if (!mq) return () => {}
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

function useSearchPlaceholder(): string {
  const phone = useSyncExternalStore(subscribePhone, () => phoneMq()?.matches ?? false, () => false)
  return phone ? PLACEHOLDER_PHONE : PLACEHOLDER
}

type Result =
  | { id: string; kind: 'aircraft'; aircraft: Aircraft }
  | { id: string; kind: 'airport'; airport: Airport }

function aircraftRank(a: Aircraft): number {
  if (a.callsign) return 0
  return a.registration ? 1 : 2
}

function matchesAircraft(a: Aircraft, query: string): boolean {
  return [a.callsign, a.registration, a.typeCode, a.icao24].some((field) => field?.toLowerCase().includes(query))
}

function matchesAirport(airport: Airport, query: string): boolean {
  return [airport.ident, airport.icao, airport.name, airport.city].some((field) => field?.toLowerCase().includes(query))
}

export function DashboardSearch() {
  const { data: traffic } = useTraffic()
  const { data: airports } = useAirports()
  const selectAircraft = useAircraftSelection((s) => s.select)
  const selectAirport = useAirportSelection((s) => s.select)
  const [query, setQuery] = useState('')
  const placeholder = useSearchPlaceholder()

  const q = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (!q) return [] as Result[]

    const aircraftHits = (traffic?.aircraft ?? [])
      .filter((aircraft) => matchesAircraft(aircraft, q))
      .sort(
        (a, b) =>
          aircraftRank(a) - aircraftRank(b) || aircraftLabel(a).localeCompare(aircraftLabel(b)),
      )
      .map((aircraft) => ({ id: `aircraft:${aircraft.icao24}`, kind: 'aircraft' as const, aircraft }))

    const airportHits = (airports?.airports ?? [])
      .filter((airport) => matchesAirport(airport, q))
      .sort((a, b) => a.ident.localeCompare(b.ident))
      .map((airport) => ({ id: `airport:${airport.id}`, kind: 'airport' as const, airport }))

    return [...aircraftHits, ...airportHits].slice(0, MAX_RESULTS)
  }, [traffic, airports, q])

  return (
    <ComboBox
      items={results}
      inputValue={query}
      onInputChange={setQuery}
      selectedKey={null}
      onSelectionChange={(key) => {
        if (typeof key !== 'string') return
        const hit = results.find((result) => result.id === key)
        if (!hit) return
        if (hit.kind === 'aircraft') selectAircraft(hit.aircraft.icao24)
        else selectAirport(hit.airport.id)
        setQuery('')
      }}
      menuTrigger="input"
      allowsEmptyCollection={q.length > 0}
      className="min-w-0 flex-1"
    >
      <Label className="sr-only">Search aircraft or airports</Label>
      <div className="relative flex items-center">
        <SearchIcon />
        <Input placeholder={placeholder} className={SEARCH_INPUT_CLASS} />
      </div>
      <Popover
        offset={8}
        className="w-(--trigger-width) min-w-72 rounded-panel border border-line bg-surface p-1 shadow-float"
      >
        <ListBox
          className="outline-none"
          renderEmptyState={() => (
            <p className="px-3 py-2.5 text-fg-muted">No aircraft or airports match “{query.trim()}”.</p>
          )}
        >
          {(item: Result) =>
            item.kind === 'aircraft' ? (
              <ListBoxItem
                id={item.id}
                textValue={aircraftLabel(item.aircraft)}
                className="grid min-h-11 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2.5 py-1 outline-none data-focused:bg-raised"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-mono text-xs font-medium text-fg">{aircraftLabel(item.aircraft)}</span>
                  <span className="truncate text-xs text-fg-muted">
                    Aircraft · {item.aircraft.typeCode ?? 'Unknown type'} · {item.aircraft.registration ?? item.aircraft.icao24}
                  </span>
                </span>
                <span>{formatAltitude(item.aircraft) ?? '—'}</span>
              </ListBoxItem>
            ) : (
              <ListBoxItem
                id={item.id}
                textValue={airportLabel(item.airport)}
                className="grid min-h-11 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2.5 py-1 outline-none data-focused:bg-raised"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-mono text-xs font-medium text-fg">{item.airport.ident}</span>
                  <span className="truncate text-xs text-fg-muted">
                    Airport · {item.airport.name}
                    {item.airport.icao ? ` · ${item.airport.icao}` : ''}
                  </span>
                </span>
                <span className="text-xs text-fg-muted">{item.airport.privateUse ? 'Private' : 'Public'}</span>
              </ListBoxItem>
            )
          }
        </ListBox>
      </Popover>
    </ComboBox>
  )
}

