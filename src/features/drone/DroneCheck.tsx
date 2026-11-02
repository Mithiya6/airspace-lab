import type { AirspaceZone } from '@common/airspace.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres, metresToFeet } from '@common/units.ts'
import { useId, useState } from 'react'
import { cn } from '../../shared/ui/cn.ts'
import { droneCheck } from './droneCheck.ts'
import { type FindingText, findingText } from './findingText.ts'
import { useGroundElevation } from './useGroundElevation.ts'
import { useUasGrid } from './useUasGrid.ts'

// The facility maps publish ceilings in 50 ft steps up to Part 107's 400 ft, so the control moves the same way.
const MAX_HEIGHT_FT = 400
const STEP_FT = 50
const DEFAULT_HEIGHT_FT = 100

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

type DroneCheckProps = Readonly<{
  point: LngLat
  /** Class B/C/D from the dashboard, so this feature never imports the airspace feature. */
  zones: readonly AirspaceZone[]
}>

type Row = FindingText & { key: string; pending?: boolean }

export function DroneCheck({ point, zones }: DroneCheckProps) {
  const [heightFt, setHeightFt] = useState(DEFAULT_HEIGHT_FT)
  const heightId = useId()
  const grid = useUasGrid({ enabled: true })
  const ground = useGroundElevation(point)

  const groundMslM = ground.data?.groundMslM ?? null
  const [laanc, ...airspace] = droneCheck({
    point,
    heightAglM: feetToMetres(heightFt),
    groundMslM,
    cells: grid.data?.cells ?? [],
    zones,
  })

  // Each half waits for its own data: the grid line never waits for the slow ground height, and an empty
  // grid while loading is never read as "outside the grid".
  const rows: Row[] = []
  if (grid.isPending) rows.push(status('grid', 'Loading the facility map…', true))
  else if (grid.isError) rows.push(status('grid', 'Facility map unavailable, so the LAANC ceiling is not shown.'))
  else if (laanc) rows.push({ key: 'grid', ...findingText(laanc) })

  if (ground.isPending) rows.push(status('ground', 'Checking ground height…', true))
  else airspace.forEach((finding, i) => rows.push({ key: `airspace-${i}`, ...findingText(finding) }))

  return (
    <section aria-labelledby="drone-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="drone-heading" className="text-sm font-semibold">
          Drone check
        </h3>
        <span className="text-xs text-fg-faint">facts, not permission</span>
      </div>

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

      <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-live="polite">
        {rows.map((row) => (
          <li key={row.key} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
            <span
              aria-hidden="true"
              className={cn(
                'mt-1.5 size-2 rounded-full',
                row.pending ? 'bg-line' : row.needsAuthorization ? 'bg-warn-fg' : 'bg-fg-faint',
              )}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn('font-medium', row.pending && 'font-normal text-fg-muted')}>{row.title}</span>
              {row.detail && <span className="text-xs text-fg-muted">{row.detail}</span>}
            </span>
          </li>
        ))}
      </ul>

      <p className="m-0 text-xs text-fg-faint">
        {groundMslM !== null && `Ground about ${feet.format(metresToFeet(groundMslM))} ft above sea level (approximate). `}
        Not FAA authorization: before flying, check an FAA-approved LAANC app or B4UFLY.
      </p>
    </section>
  )
}

function status(key: string, title: string, pending = false): Row {
  return { key, title, detail: '', needsAuthorization: false, pending }
}
