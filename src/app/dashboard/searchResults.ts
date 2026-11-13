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

  const exactResults = exact.map(airportResult)
  const aircraftPicked = aircraftHits.slice(0, PER_KIND).map(aircraftResult)
  const airportPicked = otherAirports.slice(0, PER_KIND).map(airportResult)

  const aircraftRest = aircraftHits.slice(PER_KIND).map(aircraftResult)
  const airportRest = otherAirports.slice(PER_KIND).map(airportResult)
  const fill = airportRest.length > aircraftRest.length ? [airportRest, aircraftRest] : [aircraftRest, airportRest]
  let used = exactResults.length + aircraftPicked.length + airportPicked.length
  for (const pool of fill) {
    const intoAircraft = pool === aircraftRest
    for (const item of pool) {
      if (used >= MAX_RESULTS) break
      if (intoAircraft) aircraftPicked.push(item)
      else airportPicked.push(item)
      used += 1
    }
    if (used >= MAX_RESULTS) break
  }

  return assemble(exactResults, aircraftPicked, airportPicked)
}

function assemble(exact: SearchResult[], aircraft: SearchResult[], airports: SearchResult[]): SearchResult[] {
  const ordered = [...exact, ...aircraft, ...airports]
  return ordered.length > MAX_RESULTS ? ordered.slice(0, MAX_RESULTS) : ordered
}
