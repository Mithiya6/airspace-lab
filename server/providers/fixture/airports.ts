import { AirportSnapshot } from '@common/airports.ts'
import { feetToMetres } from '@common/units.ts'
import type { AirportProvider } from '../AirportProvider.ts'

// Values fetched from the FAA US_Airport service on 2026-11-10.
const AIRPORTS = [
  {
    id: 'SFO',
    ident: 'SFO',
    icao: 'KSFO',
    name: 'San Francisco Intl',
    kind: 'airport',
    privateUse: false,
    military: false,
    operational: true,
    position: [-122.37543, 37.61881],
    elevationM: feetToMetres(13.1),
    city: 'SAN FRANCISCO',
  },
  {
    id: 'OAK',
    ident: 'OAK',
    icao: 'KOAK',
    name: 'Oakland San Francisco Bay',
    kind: 'airport',
    privateUse: false,
    military: false,
    operational: true,
    position: [-122.221164, 37.721266],
    elevationM: feetToMetres(9),
    city: 'OAKLAND',
  },
  {
    id: 'SJC',
    ident: 'SJC',
    icao: 'KSJC',
    name: 'Mineta San Jose Intl',
    kind: 'airport',
    privateUse: false,
    military: false,
    operational: true,
    position: [-121.928634, 37.363],
    elevationM: feetToMetres(62.3),
    city: 'SAN JOSE',
  },
  {
    id: 'HAF',
    ident: 'HAF',
    icao: 'KHAF',
    name: 'Half Moon Bay',
    kind: 'airport',
    privateUse: false,
    military: false,
    operational: true,
    position: [-122.50118, 37.513449],
    elevationM: feetToMetres(66.3),
    city: 'HALF MOON BAY',
  },
  {
    id: 'JMC',
    ident: 'JMC',
    icao: 'KJMC',
    name: 'Commodore Center',
    kind: 'heliport',
    privateUse: true,
    military: false,
    operational: true,
    position: [-122.512891, 37.878561],
    elevationM: feetToMetres(2),
    city: 'SAUSALITO',
  },
]

export const fixtureAirportProvider: AirportProvider = {
  async getAirports() {
    return AirportSnapshot.parse({ airports: AIRPORTS, fetchedAt: '2026-11-10T18:00:00Z' })
  },
}
