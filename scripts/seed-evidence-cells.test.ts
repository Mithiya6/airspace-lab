import type { LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG } from '@common/uas.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import {
  batchesOf,
  cellCentre,
  elevationBatchUrl,
  elevationsFromResponse,
  groundFromElevation,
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
    ...overrides,
  }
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

  it('writes INSERT OR REPLACE in cell-key order', () => {
    const sql = toSeedSql([sfo, high])
    const lines = sql.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain("'-14670:4490'")
    expect(lines[0]).toContain(`-122.25002, 37.45834, ${String(feetToMetres(400))}, 120`)
    expect(lines[1]).toContain("'-14671:4501'")
    expect(lines[1]).toContain('-122.25835, 37.50834, 0, 4')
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
  })
})
