import type { Aircraft } from '@common/aircraft.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import { isInBounds, type LngLat } from '@common/geo.ts'
import { feetToMetres, metresToFeet } from '@common/units.ts'
import { useId, useState } from 'react'
import { activeRegion } from '../../shared/config/region.ts'
import { loadState, type LoadState } from '../../shared/loadState.ts'
import { cn } from '../../shared/ui/cn.ts'
import { CellEvidence } from './CellEvidence.tsx'
import { droneCheck, type DroneFinding, type RestrictionSource } from './droneCheck.ts'
import { findingText } from './findingText.ts'
import { NearbyTraffic } from './NearbyTraffic.tsx'
import { useGroundElevation } from './useGroundElevation.ts'
import { useUasGrid } from './useUasGrid.ts'

// The facility maps publish ceilings in 50 ft steps up to Part 107's 400 ft, so the control moves the same way.
const MAX_HEIGHT_FT = 400
const STEP_FT = 50
const DEFAULT_HEIGHT_FT = 100

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

type DroneCheckProps = Readonly<{
  point: LngLat
  zones: LoadState<readonly AirspaceZone[]>
  tfrs: RestrictionSource
  charted: RestrictionSource
  traffic: LoadState<readonly Aircraft[]>
  evidence: LoadState<CeilingEvidence>
}>

export function DroneCheck({ point, zones, tfrs, charted, traffic, evidence }: DroneCheckProps) {
  const [heightFt, setHeightFt] = useState(DEFAULT_HEIGHT_FT)
  const heightId = useId()
  // The map's camera is free but its data stops at the region, so an empty answer out there would mean nothing.
  const inRegion = isInBounds(point, activeRegion.dataBounds)
  const grid = loadState(useUasGrid({ enabled: inRegion }), ({ cells }) => cells)
  const ground = loadState(useGroundElevation(point, { enabled: inRegion }), ({ groundMslM }) => groundMslM)
  const findings: DroneFinding[] = inRegion
    ? droneCheck({ point, heightAglM: feetToMetres(heightFt), grid, ground, zones, tfrs, charted })
    : [{ kind: 'outside-region', regionName: activeRegion.name }]
  const groundMslM = ground.status === 'ready' ? ground.data : null

  return (
    <section aria-labelledby="drone-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="drone-heading" className="text-sm font-semibold">
          Drone check
        </h3>
        <span className="text-xs text-fg-faint">facts, not permission</span>
      </div>

      {inRegion && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor={heightId} className="text-fg-muted">
              Height above ground
            </label>
            <output htmlFor={heightId} className="font-medium">
              {heightFt} ft AGL
            </output>
          </div>
          <input
            id={heightId}
            type="range"
            min={0}
            max={MAX_HEIGHT_FT}
            step={STEP_FT}
            value={heightFt}
            aria-valuetext={`${heightFt} feet above ground`}
            onChange={(event) => setHeightFt(Number(event.target.value))}
            className="h-6 w-full cursor-pointer accent-fg"
          />
        </div>
      )}

      <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-live="polite">
        {findings.map((finding, index) => {
          const { title, detail, needsAuthorization, pending } = findingText(finding)
          return (
            <li key={findingKey(finding, index)} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  'mt-1.5 size-2 rounded-full',
                  pending ? 'bg-line' : needsAuthorization ? 'bg-warn-fg' : 'bg-fg-faint',
                )}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={cn('font-medium', pending && 'font-normal text-fg-muted')}>{title}</span>
                {detail ? <span className="text-xs text-fg-muted">{detail}</span> : null}
              </span>
            </li>
          )
        })}
      </ul>

      {inRegion && <NearbyTraffic point={point} traffic={traffic} ground={ground} />}
      {inRegion && <CellEvidence point={point} evidence={evidence} />}

      <p className="m-0 text-xs text-fg-faint">
        {groundMslM !== null && `Ground about ${feet.format(metresToFeet(groundMslM))} ft above sea level (approximate). `}
        Not FAA authorization: before flying, check an FAA-approved LAANC app or B4UFLY.
      </p>
    </section>
  )
}

function findingKey(finding: DroneFinding, index: number): string {
  switch (finding.kind) {
    case 'restriction':
      return finding.restriction.id
    case 'airspace':
      return finding.zone.id
    case 'restrictions-unavailable':
      return `unavailable-${finding.source}`
    default:
      return `${finding.kind}-${String(index)}`
  }
}
