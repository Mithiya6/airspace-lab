import type { Aircraft } from '@common/aircraft.ts'
import type { Airport } from '@common/airports.ts'
import { aircraftLabel } from '../../features/traffic/format.ts'

const MAX_RESULTS = 6
const PER_KIND = 3

export type SearchResult =
  | { id: string; kind: 'aircraft'; aircraft: Aircraft }
  | { id: string; kind: 'airport'; airport: Airport }

function aircraftRank(aircraft: Aircraft): number {
  if (aircraft.callsign) return 0
  return aircraft.registration ? 1 : 2
}

function matchesAircraft(aircraft: Aircraft, query: string): boolean {
  return [aircraft.callsign, aircraft.registration, aircraft.typeCode, aircraft.icao24].some((field) =>
    field?.toLowerCase().includes(query),
  )
}

function matchesAirport(airport: Airport, query: string): boolean {
  return [airport.ident, airport.icao, airport.name, airport.city].some((field) => field?.toLowerCase().includes(query))
}

function exactAirport(airport: Airport, query: string): boolean {
  return airport.ident.toLowerCase() === query || airport.icao?.toLowerCase() === query
}

function aircraftResult(aircraft: Aircraft): SearchResult {
  return { id: `aircraft:${aircraft.icao24}`, kind: 'aircraft', aircraft }
}

function airportResult(airport: Airport): SearchResult {
  return { id: `airport:${airport.id}`, kind: 'airport', airport }
}

export function searchResults(
  aircraft: readonly Aircraft[],
  airports: readonly Airport[],
  query: string,
): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []

  const aircraftHits = aircraft
    .filter((item) => matchesAircraft(item, q))
    .sort((a, b) => aircraftRank(a) - aircraftRank(b) || aircraftLabel(a).localeCompare(aircraftLabel(b)))

  const airportHits = airports
    .filter((item) => matchesAirport(item, q))
    .sort((a, b) => a.ident.localeCompare(b.ident))

  const exact: Airport[] = []
  const otherAirports: Airport[] = []
  for (const airport of airportHits) {
    if (exactAirport(airport, q)) exact.push(airport)
    else otherAirports.push(airport)
  }

  const picked: SearchResult[] = exact.map(airportResult)
  if (picked.length >= MAX_RESULTS) return picked.slice(0, MAX_RESULTS)

  const aircraftTake = aircraftHits.slice(0, PER_KIND)
  const airportTake = otherAirports.slice(0, PER_KIND)
  picked.push(...aircraftTake.map(aircraftResult), ...airportTake.map(airportResult))
  if (picked.length >= MAX_RESULTS) return picked.slice(0, MAX_RESULTS)

  const aircraftRest = aircraftHits.slice(aircraftTake.length).map(aircraftResult)
  const airportRest = otherAirports.slice(airportTake.length).map(airportResult)
  const fill = airportRest.length > aircraftRest.length ? [airportRest, aircraftRest] : [aircraftRest, airportRest]
  for (const pool of fill) {
    for (const item of pool) {
      if (picked.length >= MAX_RESULTS) return picked
      picked.push(item)
    }
  }
  return picked
}
