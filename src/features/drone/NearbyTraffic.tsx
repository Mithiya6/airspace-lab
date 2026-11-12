import type { Aircraft } from '@common/aircraft.ts'
import type { AltimeterReading } from '@common/altitude.ts'
import type { LngLat } from '@common/geo.ts'
import { NEAR_CEILING_AGL_M, NEAR_RADIUS_M, trafficNear, type NearbyAircraft } from '@common/trafficNear.ts'
import { metresToFeet, metresToNauticalMiles } from '@common/units.ts'
import type { LoadState } from '../../shared/loadState.ts'

const MAX_ROWS = 5
const LEVEL_MPS = 1
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const miles = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const radiusNm = miles.format(metresToNauticalMiles(NEAR_RADIUS_M))
const ceilingFt = feet.format(metresToFeet(NEAR_CEILING_AGL_M))

type NearbyTrafficProps = Readonly<{
  point: LngLat
  traffic: LoadState<readonly Aircraft[]>
  ground: LoadState<number>
  altimeter?: AltimeterReading | null
}>

export function NearbyTraffic({ point, traffic, ground, altimeter = null }: NearbyTrafficProps) {
  return (
    <section aria-labelledby="nearby-heading" className="flex flex-col gap-2 border-t border-line pt-3">
      <div className="flex flex-col gap-0.5">
        <h4 id="nearby-heading" className="text-sm font-semibold">
          Manned traffic nearby now
        </h4>
        <p className="m-0 text-xs text-fg-muted">
          ADS-B aircraft within {radiusNm} NM and below about {ceilingFt} ft above the ground here.
        </p>
      </div>
      <div aria-live="polite">
        <NearbyList point={point} traffic={traffic} ground={ground} altimeter={altimeter} />
      </div>
      <p className="m-0 text-xs text-fg-faint">
        Other drones, and aircraft without ADS-B, are not shown.{' '}
        {altimeter
          ? `Heights use MSL (QNH from ${altimeter.icao}).`
          : 'Heights come from pressure altitude and are approximate.'}{' '}
        Updates every 10 seconds.
      </p>
    </section>
  )
}

function NearbyList({ point, traffic, ground, altimeter = null }: NearbyTrafficProps) {
  if (traffic.status === 'pending' || ground.status === 'pending') {
    return <p className="m-0 text-fg-muted">Checking live traffic…</p>
  }
  if (traffic.status === 'error') {
    return <p className="m-0">Live traffic unavailable, so nearby aircraft are not known.</p>
  }
  const groundMslM = ground.status === 'ready' ? ground.data : 0
  const near = trafficNear(traffic.data, point, groundMslM, altimeter)
  if (near.length === 0) return <p className="m-0">None seen right now.</p>

  return (
    <>
      <p className="m-0 mb-1.5 font-medium">
        {near.length === 1 ? '1 aircraft' : `${near.length} aircraft`} within {radiusNm} NM
      </p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {near.slice(0, MAX_ROWS).map((n) => (
          <li key={n.aircraft.icao24} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-mono text-xs font-medium">{label(n.aircraft)}</span>
              <span className="truncate text-xs text-fg-muted">
                {miles.format(metresToNauticalMiles(n.distanceM))} NM {compass(n.bearingDeg)} · {trend(n.aircraft)}
              </span>
            </span>
            <span className="text-end text-xs">
              {heightText(n, ground.status === 'ready')}
            </span>
          </li>
        ))}
      </ul>
      {near.length > MAX_ROWS && <p className="m-0 mt-1.5 text-xs text-fg-muted">and {near.length - MAX_ROWS} more</p>}
    </>
  )
}

function label(a: Aircraft): string {
  return a.callsign?.trim() || a.registration || a.icao24.toUpperCase()
}

function compass(bearing: number): string {
  return COMPASS[Math.round(bearing / 45) % COMPASS.length] ?? 'N'
}

function trend({ verticalRateMps: rate }: Aircraft): string {
  if (rate === null) return 'climb rate unknown'
  if (rate > LEVEL_MPS) return 'climbing'
  if (rate < -LEVEL_MPS) return 'descending'
  return 'level'
}

function heightText(n: NearbyAircraft, groundKnown: boolean): string {
  const ft = feet.format(Math.max(0, metresToFeet(n.heightAboveGroundM)))
  return groundKnown ? `~${ft} ft above ground` : `~${ft} ft MSL`
}
