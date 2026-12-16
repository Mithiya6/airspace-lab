import type { Airport } from '@common/airports.ts'
import type { LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG } from '@common/uas.ts'
import { feetToMetres, nauticalMilesToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import {
  AIRPORT_NEAR_NM,
  PAD_NEAR_NM,
  batchesOf,
  cellCentre,
  elevationBatchUrl,
  elevationsFromResponse,
  groundFromElevation,
  nearAirportIdent,
  toCellIndex,
  toSeedCell,
  toSeedSql,
  type SeedCell,
} from './seed-evidence-cells.ts'

const corner: LngLat = [-122.25835, 37.50834]

function seed(overrides: Partial<SeedCell> = {}): SeedCell {
  return {
    cellKey: '-14671:4501',
    southWest: corner,
    ceilingAglM: 0,
    groundMslM: 4,
    nearAirport: null,
    ...overrides,
  }
}

function field(
  overrides: Partial<Airport> & Pick<Airport, 'ident' | 'kind' | 'position'>,
): Airport {
  return {
    id: overrides.ident,
    icao: null,
    name: overrides.ident,
    privateUse: false,
    military: false,
    operational: true,
    elevationM: 0,
    city: null,
    ...overrides,
  }
}

/** South-west corner whose centre sits at `centre`. */
function cornerForCentre([lng, lat]: LngLat): LngLat {
  return [lng - UAS_CELL_DEG / 2, lat - UAS_CELL_DEG / 2]
}

describe('cellCentre', () => {
  it('sits half a cell east and north of the stored corner', () => {
    const [lng, lat] = cellCentre(corner)
    expect(lng - corner[0]).toBeCloseTo(UAS_CELL_DEG / 2)
    expect(lat - corner[1]).toBeCloseTo(UAS_CELL_DEG / 2)
  })
})

describe('batchesOf', () => {
  it('splits a grid into requests of 100, with a short last batch', () => {
    const items = Array.from({ length: 250 }, (_, index) => index)
    const batches = batchesOf(items, 100)
    expect(batches.map((batch) => batch.length)).toEqual([100, 100, 50])
    expect(batches[2]?.[0]).toBe(200)
  })
})

describe('elevation batches', () => {
  it('lists latitude and longitude in the same point order', () => {
    const url = elevationBatchUrl([
      [-122.25418, 37.51251],
      [-122.2, 37.6],
    ])
    expect(url).toBe(
      'https://api.open-meteo.com/v1/elevation?latitude=37.51251,37.60000&longitude=-122.25418,-122.20000',
    )
  })

  it('rejects a response that does not have one height per point', () => {
    expect(elevationsFromResponse({ elevation: [1, 2] }, 2)).toEqual([1, 2])
    expect(() => elevationsFromResponse({ elevation: [1] }, 2)).toThrow(/returned 1 for 2/)
    expect(() => elevationsFromResponse({ nope: true }, 1)).toThrow(/unexpected shape/)
  })
})

describe('groundFromElevation', () => {
  it('counts ground below sea level as 0 and keeps a hill', () => {
    expect(groundFromElevation(-2.4)).toBe(0)
    expect(groundFromElevation(0)).toBe(0)
    expect(groundFromElevation(86.5)).toBe(86.5)
  })

  it('rejects a missing or impossible height', () => {
    expect(() => groundFromElevation(Number.NaN)).toThrow(/out of range/)
    expect(() => groundFromElevation(9001)).toThrow(/out of range/)
  })
})

describe('seed output', () => {
  const sfo = seed()
  const high = seed({
    cellKey: '-14670:4490',
    southWest: [-122.25002, 37.45834],
    ceilingAglM: feetToMetres(400),
    groundMslM: 120,
  })

  it('writes INSERT OR REPLACE in cell-key order, including near_airport', () => {
    const tagged = seed({ nearAirport: 'KSFO' })
    const sql = toSeedSql([tagged, high])
    const lines = sql.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain("'-14670:4490'")
    expect(lines[0]).toContain(`-122.25002, 37.45834, ${String(feetToMetres(400))}, 120, NULL`)
    expect(lines[1]).toContain("'-14671:4501'")
    expect(lines[1]).toContain("-122.25835, 37.50834, 0, 4, 'KSFO'")
    expect(sql.endsWith('\n')).toBe(true)
  })

  it('writes a compact index of ceiling and ground', () => {
    const ceiling = JSON.stringify(feetToMetres(400))
    expect(toCellIndex([sfo, high]).trim()).toBe(`{"-14670:4490":[${ceiling},120],"-14671:4501":[0,4]}`)
  })

  it('refuses two corners that fall in the same cell', () => {
    expect(() => toSeedSql([sfo, seed({ southWest: [-122.25, 37.5] })])).toThrow(/duplicate cell key/)
    expect(() => toCellIndex([sfo, sfo])).toThrow(/duplicate cell key/)
  })
})

describe('toSeedCell', () => {
  it('keys the cell from its corner', () => {
    expect(toSeedCell({ southWest: corner, ceilingAglM: 15.24 }, 3).cellKey).toBe('-14671:4501')
    expect(toSeedCell({ southWest: corner, ceilingAglM: 15.24 }, 3, 'KSQL').nearAirport).toBe('KSQL')
  })
})

describe('nearAirportIdent', () => {
  const sfo = field({
    ident: 'SFO',
    icao: 'KSFO',
    kind: 'airport',
    position: [-122.37543, 37.61881],
  })
  const sql = field({
    ident: 'SQL',
    icao: 'KSQL',
    kind: 'airport',
    position: [-122.2495, 37.5119],
  })
  const pad = field({
    ident: 'JMC',
    icao: null,
    kind: 'heliport',
    position: [-122.512891, 37.878561],
  })

  it('tags an SFO runway cell with KSFO', () => {
    expect(nearAirportIdent(sfo.position, [sfo, sql, pad])).toBe('KSFO')
  })

  it('leaves a cell 3 NM from SFO untagged', () => {
    const metresPerDegLat = 111_320
    const threeNmLat = sfo.position[1] + nauticalMilesToMetres(3) / metresPerDegLat
    expect(nearAirportIdent([sfo.position[0], threeNmLat], [sfo])).toBeNull()
  })

  it('tags a small-airport runway cell with that ICAO', () => {
    expect(nearAirportIdent(sql.position, [sfo, sql])).toBe('KSQL')
  })

  it('tags a heliport only inside the 0.3 NM pad radius, using ident when ICAO is missing', () => {
    expect(nearAirportIdent(pad.position, [pad])).toBe('JMC')
    const neighbourLat =
      pad.position[1] + nauticalMilesToMetres(PAD_NEAR_NM * 0.5) / 111_320
    expect(nearAirportIdent([pad.position[0], neighbourLat], [pad])).toBe('JMC')
    const outsideLat = pad.position[1] + nauticalMilesToMetres(AIRPORT_NEAR_NM) / 111_320
    expect(nearAirportIdent([pad.position[0], outsideLat], [pad])).toBeNull()
  })

  it('ignores a closed airfield even when the centre is on top of it', () => {
    const closed = field({ ...sfo, operational: false })
    expect(nearAirportIdent(sfo.position, [closed])).toBeNull()
  })

  it('uses the cell centre derived from a south-west corner', () => {
    const sw = cornerForCentre(sfo.position)
    expect(nearAirportIdent(cellCentre(sw), [sfo])).toBe('KSFO')
  })
})
