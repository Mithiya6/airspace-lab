import { TrafficSnapshot } from '@common/aircraft.ts'
import { isInBounds } from '@common/geo.ts'
import type { TrafficProvider } from '../TrafficProvider.ts'

const AIRCRAFT = [
  {
    icao24: 'a36659',
    callsign: 'UPS948',
    onGround: false,
    position: [-122.21, 37.69],
    registration: 'N318UP',
    altitudeM: 7.6,
    typeCode: 'B763',
    groundSpeedMps: 68.3,
    trackDeg: 309.8,
    verticalRateMps: -2.9,
  },
  {
    icao24: 'a5cdb3',
    callsign: 'OPS17',
    onGround: true,
    position: [-122.3926, 37.6288],
    registration: 'N473QX',
    altitudeM: null,
    typeCode: null,
    groundSpeedMps: 0,
    trackDeg: null,
    verticalRateMps: null,
  },
]

function fixtureSnapshot(): TrafficSnapshot {
  return TrafficSnapshot.parse({
    time: new Date().toISOString(),
    source: 'fixture',
    aircraft: AIRCRAFT,
  })
}

export const fixtureTrafficProvider: TrafficProvider = {
  async getSnapshot() {
    return fixtureSnapshot()
  },
  async getLowTraffic(bounds, maxAltitudeM) {
    const snapshot = fixtureSnapshot()
    return {
      time: snapshot.time,
      source: snapshot.source,
      aircraft: snapshot.aircraft.filter((aircraft) => {
        if (aircraft.onGround || aircraft.altitudeM === null || aircraft.altitudeM > maxAltitudeM) return false
        return isInBounds(aircraft.position, bounds)
      }),
    }
  },
}
