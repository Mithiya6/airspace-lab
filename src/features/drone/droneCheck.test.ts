import type { AirspaceZone } from '@common/airspace.ts'
import type { LngLat } from '@common/geo.ts'
import type { UasCell } from '@common/uas.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { type DroneFinding, droneCheck } from './droneCheck.ts'
import { findingText } from './findingText.ts'

const SFO_RUNWAYS: LngLat = [-122.371, 37.62]
const MOUNT_DIABLO: LngLat = [-121.9142, 37.8817]

// The real 0 ft cell over SFO's runways, and a 400 ft cell placed over Mount Diablo for the AGL test.
const sfoCell: UasCell = { southWest: [-122.37502, 37.61667], ceilingAglM: 0 }
const diabloCell: UasCell = { southWest: [-121.91667, 37.875], ceilingAglM: feetToMetres(400) }

function square([lng, lat]: LngLat, half = 0.02): LngLat[] {
  return [
    [lng - half, lat - half],
    [lng + half, lat - half],
    [lng + half, lat + half],
    [lng - half, lat + half],
    [lng - half, lat - half],
  ]
}

function zone(id: string, centre: LngLat, floor: AirspaceZone['floor'], ceilingFeet: number): AirspaceZone {
  return {
    id,
    ident: id.slice(0, 3).toUpperCase(),
    name: `${id} CLASS B`,
    airspaceClass: 'B',
    floor,
    ceiling: { altitudeM: feetToMetres(ceilingFeet), reference: 'MSL', inclusive: true },
    hours: 'continuous',
    polygon: [square(centre)],
  }
}

const sfoSurface = zone('sfo-surface', SFO_RUNWAYS, { altitudeM: 0, reference: 'SFC' }, 10_000)
// A shelf over the mountain from 4,000 ft MSL: 300 ft above the 3,847 ft summit is inside it, 100 ft is not.
const diabloShelf = zone('dia-4000', MOUNT_DIABLO, { altitudeM: feetToMetres(4000), reference: 'MSL' }, 10_000)

const cells = [sfoCell, diabloCell]
const zones = [sfoSurface, diabloShelf]

const check = (point: LngLat, heightFeet: number, groundFeet: number | null) =>
  droneCheck({
    point,
    heightAglM: feetToMetres(heightFeet),
    groundMslM: groundFeet === null ? null : feetToMetres(groundFeet),
    cells,
    zones,
  })

const kinds = (findings: DroneFinding[]) => findings.map((f) => f.kind)

describe('droneCheck', () => {
  it('over SFO’s runways: LAANC cannot auto-approve, and the Class B surface area needs authorization', () => {
    const findings = check(SFO_RUNWAYS, 100, 10)

    expect(kinds(findings)).toEqual(['laanc', 'airspace'])
    expect(findingText(findings[0] ?? { kind: 'laanc-none' }).title).toBe('LAANC cannot auto-approve here')
    expect(findingText(findings[1] ?? { kind: 'laanc-none' }).title).toBe('SFO Class B: ATC / LAANC authorization required')
  })

  it('stands the drone on the ground: 300 ft above Mount Diablo’s summit is inside a 4,000 ft shelf, 100 ft is not', () => {
    expect(kinds(check(MOUNT_DIABLO, 300, 3847))).toEqual(['laanc', 'airspace'])
    expect(kinds(check(MOUNT_DIABLO, 100, 3847))).toEqual(['laanc', 'airspace-clear'])
  })

  it('compares the grid ceiling with the AGL height directly, whatever the ground', () => {
    const at = (heightFeet: number) => findingText(check(MOUNT_DIABLO, heightFeet, 3847)[0] ?? { kind: 'laanc-none' })

    expect(at(0)).toMatchObject({ title: 'LAANC can authorize up to 400 ft AGL', needsAuthorization: false })
    expect(at(400).detail).toBe('400 ft is within that ceiling.')
  })

  it('counts only surface zones for a drone on the ground', () => {
    const findings = check(MOUNT_DIABLO, 0, 3847)
    expect(kinds(findings)).toEqual(['laanc', 'airspace-clear'])
  })

  it('still gives the grid ceiling when the ground elevation is unknown, and says airspace was not checked', () => {
    const findings = check(SFO_RUNWAYS, 100, null)

    expect(kinds(findings)).toEqual(['laanc', 'airspace-unchecked'])
    expect(findingText(findings[1] ?? { kind: 'laanc-none' }).detail).toMatch(/Class B, C and D were not checked/)
  })

  it('says when a point is outside the facility map grid', () => {
    expect(kinds(check([-123.1, 37.0], 100, 0))).toEqual(['laanc-none', 'airspace-clear'])
  })
})

describe('findingText', () => {
  const every: DroneFinding[] = [
    { kind: 'laanc', ceilingAglM: 0, heightAglM: 30 },
    { kind: 'laanc', ceilingAglM: feetToMetres(100), heightAglM: feetToMetres(50) },
    { kind: 'laanc', ceilingAglM: feetToMetres(100), heightAglM: feetToMetres(200) },
    { kind: 'laanc-none' },
    { kind: 'airspace', zone: sfoSurface, heightMslM: 40, groundMslM: 3 },
    { kind: 'airspace-clear', heightMslM: 40, groundMslM: 3 },
    { kind: 'airspace-unchecked' },
  ]

  it('never gives a verdict', () => {
    for (const finding of every) {
      const { title, detail } = findingText(finding)
      expect(`${title} ${detail}`).not.toMatch(/\b(allowed|permitted|forbidden|no-fly|prohibited|legal|safe to fly)\b/i)
    }
  })

  it('marks a height above the ceiling as needing more than LAANC', () => {
    expect(findingText({ kind: 'laanc', ceilingAglM: feetToMetres(100), heightAglM: feetToMetres(200) })).toMatchObject({
      detail: '200 ft is above it. Requests above the ceiling need further FAA coordination.',
      needsAuthorization: true,
    })
  })

  it('never reads "outside Class B, C or D" as clearance', () => {
    expect(findingText({ kind: 'airspace-clear', heightMslM: 40, groundMslM: 3 }).detail).toMatch(/not clearance to fly/)
  })
})
