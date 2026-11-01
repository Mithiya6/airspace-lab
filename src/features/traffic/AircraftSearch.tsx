import type { Aircraft } from '@common/aircraft.ts'
import { useMemo, useState } from 'react'
import { ComboBox, Input, Label, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import { aircraftLabel, formatAltitude } from './format.ts'
import { SEARCH_INPUT_CLASS, SEARCH_PLACEHOLDER, SearchIcon } from './searchField.tsx'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

// Enough to find one aircraft; the search must stay usable when the map covers the whole world.
const MAX_RESULTS = 6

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

export function AircraftSearch() {
  const { data } = useTraffic()
  const select = useAircraftSelection((s) => s.select)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const results = useMemo(
    () =>
      q
        ? (data?.aircraft ?? [])
            .filter((a) => matches(a, q))
            .sort(byIdentity)
            .slice(0, MAX_RESULTS)
            .map((a) => ({ id: a.icao24, aircraft: a }))
        : [],
    [data, q],
  )

  return (
    <ComboBox
      items={results}
      inputValue={query}
      onInputChange={setQuery}
      selectedKey={null}
      onSelectionChange={(key) => {
        if (typeof key !== 'string') return
        select(key)
        setQuery('')
      }}
      menuTrigger="input"
      // An empty menu is only useful to say "no match"; with an empty field it would just hang open.
      allowsEmptyCollection={q.length > 0}
      className="min-w-0 flex-1"
    >
      <Label className="sr-only">Search aircraft</Label>
      <div className="relative flex items-center">
        <SearchIcon />
        <Input placeholder={SEARCH_PLACEHOLDER} className={SEARCH_INPUT_CLASS} />
      </div>
      <Popover
        offset={8}
        className="w-(--trigger-width) min-w-72 rounded-panel border border-line bg-surface p-1 shadow-float"
      >
        <ListBox
          className="outline-none"
          renderEmptyState={() => (
            <p className="px-3 py-2.5 text-fg-muted">No aircraft match “{query.trim()}”.</p>
          )}
        >
          {({ aircraft: a }: { aircraft: Aircraft }) => (
            <ListBoxItem
              id={a.icao24}
              textValue={aircraftLabel(a)}
              className="grid min-h-11 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2.5 py-1.5 outline-none data-focused:bg-raised"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-mono font-semibold">{aircraftLabel(a)}</span>
                <span className="truncate text-xs text-fg-muted">
                  {a.typeCode ?? 'Unknown type'} · {a.registration ?? a.icao24}
                </span>
              </span>
              <span className="font-mono">{formatAltitude(a) ?? '—'}</span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  )
}
