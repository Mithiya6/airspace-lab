import type { AirspaceZone } from '@common/airspace.ts'
import type { LngLat } from '@common/geo.ts'
import type { Restriction } from '@common/restrictions.ts'
import type { UasCell } from '@common/uas.ts'
import { feetToMetres, nauticalMilesToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { type DroneCheckInput, type DroneFinding, droneCheck, type RestrictionSource } from './droneCheck.ts'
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
    [lng - half, lat - half],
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
const none: RestrictionSource = { status: 'ready', data: [] }

const check = (
  point: LngLat,
  heightFeet: number,
  groundFeet: number | null,
  extras: Partial<Omit<DroneCheckInput, 'point' | 'heightAglM'>> = {},
) =>
  droneCheck({
    point,
    heightAglM: feetToMetres(heightFeet),
    grid: { status: 'ready', data: cells },
    ground: groundFeet === null ? { status: 'error' } : { status: 'ready', data: feetToMetres(groundFeet) },
    zones: { status: 'ready', data: zones },
    tfrs: none,
    charted: none,
    ...extras,
  })

const kinds = (findings: DroneFinding[]) => findings.map((f) => f.kind)
const titles = (findings: DroneFinding[]) => findings.map((f) => findingText(f).title)

describe('droneCheck', () => {
  it('over SFO’s runways: LAANC cannot auto-approve, and the Class B surface area needs authorization', () => {
    const findings = check(SFO_RUNWAYS, 100, 10)

    expect(kinds(findings)).toEqual(['laanc', 'airspace', 'restrictions-clear'])
    expect(findingText(findings[0] ?? { kind: 'laanc-none' }).title).toBe('LAANC cannot auto-approve here')
    expect(findingText(findings[1] ?? { kind: 'laanc-none' }).title).toBe('SFO Class B: ATC / LAANC authorization required')
  })

  it('stands the drone on the ground: 300 ft above Mount Diablo’s summit is inside a 4,000 ft shelf, 100 ft is not', () => {
    expect(kinds(check(MOUNT_DIABLO, 300, 3847))).toEqual(['laanc', 'airspace', 'restrictions-clear'])
    expect(kinds(check(MOUNT_DIABLO, 100, 3847))).toEqual(['laanc', 'airspace-clear', 'restrictions-clear'])
  })

  it('compares the grid ceiling with the AGL height directly, whatever the ground', () => {
    const at = (heightFeet: number) => findingText(check(MOUNT_DIABLO, heightFeet, 3847)[0] ?? { kind: 'laanc-none' })

    expect(at(0)).toMatchObject({ title: 'LAANC can authorize up to 400 ft AGL', needsAuthorization: false })
    expect(at(400).detail).toBe('400 ft is within that ceiling.')
  })

  it('counts only surface zones for a drone on the ground', () => {
    expect(kinds(check(MOUNT_DIABLO, 0, 3847))).toEqual(['laanc', 'airspace-clear', 'restrictions-clear'])
  })

  it('still gives the grid ceiling when the ground elevation is unknown, and says airspace was not checked', () => {
    const findings = check(SFO_RUNWAYS, 100, null)

    expect(kinds(findings)).toEqual(['laanc', 'airspace-unchecked', 'restrictions-clear'])
    expect(findingText(findings[1] ?? { kind: 'laanc-none' }).detail).toMatch(/Class B, C and D were not checked/)
  })

  it('says when a point is outside the facility map grid', () => {
    expect(kinds(check([-123.1, 37.0], 100, 0))).toEqual(['laanc-none', 'airspace-clear', 'restrictions-clear'])
  })

  it('does not read a pending grid as "outside the grid"', () => {
    expect(kinds(check(SFO_RUNWAYS, 100, 10, { grid: { status: 'pending' } }))).toEqual([
      'grid-pending',
      'airspace',
      'restrictions-clear',
    ])
  })

  it('does not read a pending ground height as "airspace not checked"', () => {
    expect(kinds(check(SFO_RUNWAYS, 100, 10, { ground: { status: 'pending' } }))).toEqual([
      'laanc',
      'ground-pending',
      'restrictions-pending',
    ])
  })

  it('does not read loading airspace as "not inside Class B, C or D"', () => {
    expect(kinds(check(SFO_RUNWAYS, 100, 10, { zones: { status: 'pending' } }))).toEqual([
      'laanc',
      'airspace-pending',
      'restrictions-clear',
    ])
  })

  it('does not read failed airspace as "not inside Class B, C or D", whatever the ground height is doing', () => {
    const failedZones = { zones: { status: 'error' } } as const
    const expected = ['laanc', 'airspace-unavailable']

    expect(kinds(check(SFO_RUNWAYS, 100, 10, failedZones)).slice(0, 2)).toEqual(expected)
    expect(kinds(check(SFO_RUNWAYS, 100, null, failedZones)).slice(0, 2)).toEqual(expected)
    expect(kinds(check(SFO_RUNWAYS, 100, 10, { ...failedZones, ground: { status: 'pending' } })).slice(0, 2)).toEqual(expected)
  })

  it('does not read a pending TFR list as "no TFR"', () => {
    expect(kinds(check(SFO_RUNWAYS, 100, 10, { tfrs: { status: 'pending' } }))).toEqual([
      'laanc',
      'airspace',
      'restrictions-pending',
    ])
  })
})

const ORACLE_PARK: LngLat = [-122.3897, 37.7784]

// FDC NOTAM 4/3621 around Oracle Park: surface up to and including 3,000 ft AGL, 3 NM, during events.
const oraclePark: Restriction = {
  id: 'stadium-oracle',
  kind: 'stadium',
  name: 'Oracle Park',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
  schedule: { type: 'event' },
  geometry: { type: 'circle', center: ORACLE_PARK, radiusM: nauticalMilesToMetres(3) },
}

// The same small square over Oracle Park with two real TFR limit styles: 4/3635's HEI (AGL) and 6/4140's
// surface to 10,000 ft MSL, which needs the ground height. Periods are those TFRs' real ones.
const tfrAgl: Restriction = {
  id: 'tfr-4/3635-820',
  kind: 'tfr',
  notamId: '4/3635',
  name: 'DISNEYLAND THEME PARK, ANAHEIM',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
  schedule: { type: 'window', periods: [{ from: null, to: null, daily: null }] },
  geometry: { type: 'polygon', polygon: [square(ORACLE_PARK, 0.01)] },
}
const tfrMsl: Restriction = {
  ...tfrAgl,
  id: 'tfr-6/4140-2535',
  notamId: '6/4140',
  name: 'Punta Gorda',
  ceiling: { reference: 'MSL', altitudeM: feetToMetres(10_000), inclusive: true },
  schedule: {
    type: 'window',
    periods: [
      { from: '2026-11-06T16:00:00Z', to: '2026-11-06T19:30:00Z', daily: null },
      { from: '2026-11-07T16:00:00Z', to: '2026-11-07T19:30:00Z', daily: null },
      { from: '2026-11-08T16:00:00Z', to: '2026-11-08T19:30:00Z', daily: null },
      { from: '2026-11-09T16:00:00Z', to: '2026-11-09T19:30:00Z', daily: null },
    ],
  },
}

const ready = (...restrictions: Restriction[]): RestrictionSource => ({ status: 'ready', data: restrictions })
const failed: RestrictionSource = { status: 'error' }

const isRestrictionFinding = (finding: DroneFinding): boolean =>
  finding.kind === 'restriction' ||
  finding.kind === 'restrictions-unavailable' ||
  finding.kind === 'restrictions-clear' ||
  finding.kind === 'restrictions-pending'

const restrictionsAt = (heightFeet: number, groundFeet: number | null, tfrs: RestrictionSource, charted: RestrictionSource) =>
  check(ORACLE_PARK, heightFeet, groundFeet, { grid: { status: 'ready', data: [] }, zones: { status: 'ready', data: [] }, tfrs, charted }).filter(
    isRestrictionFinding,
  )

describe('droneCheck restrictions', () => {
  it('finds the stadium TFR at 200 ft AGL but not at 3,500 ft, which is above its 3,000 ft ceiling', () => {
    expect(titles(restrictionsAt(200, 10, none, ready(oraclePark)))).toEqual(['Oracle Park: stadium TFR during events'])
    expect(titles(restrictionsAt(3500, 10, none, ready(oraclePark)))).toEqual(['No TFR or charted restriction here'])
  })

  it('needs no ground height for an AGL TFR, and says "not known" for an MSL one without it', () => {
    const findings = restrictionsAt(400, null, ready(tfrAgl, tfrMsl), none)

    expect(findings.map((f) => f.kind === 'restriction' && f.fit)).toEqual(['inside', 'unknown'])
    expect(findingText(findings[1] ?? { kind: 'restrictions-clear' }).detail).toMatch(/whether this height is inside its limits is not known/)
  })

  it('lists TFRs before charted restrictions', () => {
    expect(titles(restrictionsAt(200, 10, ready(tfrAgl), ready(oraclePark)))).toEqual([
      'TFR 4/3635: DISNEYLAND THEME PARK, ANAHEIM',
      'Oracle Park: stadium TFR during events',
    ])
  })

  it('says "TFRs unavailable" when the feed failed, never "no TFR", and still lists what the other source found', () => {
    const findings = restrictionsAt(200, 10, failed, ready(oraclePark))

    expect(titles(findings)).toEqual(['Oracle Park: stadium TFR during events', 'TFRs unavailable'])
    expect(titles(restrictionsAt(200, 10, failed, none))).toEqual(['TFRs unavailable'])
  })

  it('says each failed source separately', () => {
    expect(titles(restrictionsAt(200, 10, failed, failed))).toEqual(['TFRs unavailable', 'Charted restrictions unavailable'])
  })
})

describe('findingText for restrictions', () => {
  it('gives limits and every published period in UTC, up to three, then a count', () => {
    const [finding] = restrictionsAt(400, 10, ready(tfrMsl), none)

    expect(findingText(finding ?? { kind: 'restrictions-clear' }).detail).toBe(
      'Surface to 10,000 ft MSL. Published: 6 Nov 2026, 16:00 – 6 Nov 2026, 19:30 UTC; 7 Nov 2026, 16:00 – 7 Nov 2026, 19:30 UTC; 8 Nov 2026, 16:00 – 8 Nov 2026, 19:30 UTC; and 1 more. Check the NOTAM for exact times and conditions.',
    )
  })

  it('shows daily hours and open-ended TFRs as published', () => {
    const daily: Restriction = {
      ...tfrAgl,
      schedule: { type: 'window', periods: [{ from: '2026-11-01T14:00:00Z', to: '2026-11-07T23:59:00Z', daily: { start: '14:00', end: '23:59' } }] },
    }
    const text = (r: Restriction) => findingText({ kind: 'restriction', restriction: r, fit: 'inside' }).detail

    expect(text(daily)).toMatch(/^Surface to 3,000 ft AGL\. Published: 1 Nov 2026 – 7 Nov 2026, daily 14:00–23:59 UTC\./)
    expect(text(tfrAgl)).toMatch(/Published: no end date published\./)
  })

  it('names flight levels and "up to but not including" ceilings', () => {
    const warning: Restriction = {
      id: 'sua-w285b',
      kind: 'sua',
      suaType: 'W',
      name: 'W-285B',
      floor: { reference: 'SFC' },
      ceiling: { reference: 'STD', altitudeM: feetToMetres(19_000), inclusive: false },
      schedule: { type: 'part-time', text: '0630 - 2100, MON - FRI, OTHER TIMES BY NOTAM' },
      geometry: oraclePark.geometry,
    }

    expect(findingText({ kind: 'restriction', restriction: warning, fit: 'inside' })).toEqual({
      title: 'W-285B: warning area',
      detail: 'Surface to just below FL190. Times of use: 0630 - 2100, MON - FRI, OTHER TIMES BY NOTAM.',
      needsAuthorization: false,
    })
  })
})

describe('findingText', () => {
  const every: DroneFinding[] = [
    { kind: 'grid-pending' },
    { kind: 'grid-unavailable' },
    { kind: 'laanc', ceilingAglM: 0, heightAglM: 30 },
    { kind: 'laanc', ceilingAglM: feetToMetres(100), heightAglM: feetToMetres(50) },
    { kind: 'laanc', ceilingAglM: feetToMetres(100), heightAglM: feetToMetres(200) },
    { kind: 'laanc-none' },
    { kind: 'ground-pending' },
    { kind: 'airspace', zone: sfoSurface, heightMslM: 40, groundMslM: 3 },
    { kind: 'airspace-clear', heightMslM: 40, groundMslM: 3 },
    { kind: 'airspace-unchecked' },
    { kind: 'airspace-pending' },
    { kind: 'airspace-unavailable' },
    { kind: 'outside-region', regionName: 'SF Bay Area' },
    { kind: 'restrictions-pending' },
    { kind: 'restriction', restriction: oraclePark, fit: 'inside' },
    { kind: 'restriction', restriction: tfrMsl, fit: 'unknown' },
    ...(['A', 'D', 'MOA', 'P', 'R', 'W'] as const).map(
      (suaType): DroneFinding => ({ kind: 'restriction', restriction: { ...tfrAgl, kind: 'sua', suaType }, fit: 'inside' }),
    ),
    { kind: 'restrictions-unavailable', source: 'tfrs' },
    { kind: 'restrictions-unavailable', source: 'charted' },
    { kind: 'restrictions-clear' },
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
