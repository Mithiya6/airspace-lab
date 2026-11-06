import { describe, expect, it } from 'vitest'
import { aglToMsl, cellAt, UAS_CELL_DEG, UasCell, UasGrid } from './uas.ts'
import { feetToMetres } from './units.ts'

// Two neighbouring cells as the FAA layer has them near San Carlos: a 50 ft ceiling and a 0 ft one.
const fiftyFeet: UasCell = { southWest: [-122.25835, 37.50834], ceilingAglM: feetToMetres(50) }
const zeroFeet: UasCell = { southWest: [-122.25002, 37.50834], ceilingAglM: 0 }

describe('UasCell', () => {
  it('accepts ceilings from 0 to 400 ft above ground', () => {
    expect(UasCell.safeParse(zeroFeet).success).toBe(true)
    expect(UasCell.safeParse({ ...fiftyFeet, ceilingAglM: feetToMetres(400) }).success).toBe(true)
  })

  it('rejects a ceiling above 400 ft, which the facility maps never publish', () => {
    expect(UasCell.safeParse({ ...fiftyFeet, ceilingAglM: feetToMetres(450) }).success).toBe(false)
  })
})

describe('UasGrid', () => {
  it('accepts a grid with an ISO effective date', () => {
    expect(UasGrid.safeParse({ source: 'faa', effective: '2026-10-29', cells: [fiftyFeet] }).success).toBe(true)
  })

  it('rejects the FAA’s US-style date, which the provider must convert', () => {
    expect(UasGrid.safeParse({ source: 'faa', effective: '10/29/2026', cells: [] }).success).toBe(false)
  })
})

describe('cellAt', () => {
  it('finds the cell whose square contains the point', () => {
    const inside: [number, number] = [-122.254, 37.512]
    expect(cellAt([zeroFeet, fiftyFeet], inside)).toBe(fiftyFeet)
  })

  it('gives a point on a shared edge to the cell east of it, never to both', () => {
    const edge: [number, number] = [fiftyFeet.southWest[0] + UAS_CELL_DEG, 37.512]
    expect(cellAt([fiftyFeet, zeroFeet], edge)).toBe(zeroFeet)
  })

  it('is undefined outside the grid', () => {
    expect(cellAt([fiftyFeet, zeroFeet], [-121.0, 37.0])).toBeUndefined()
  })
})

describe('aglToMsl', () => {
  it('stands a drone height on the ground under it', () => {
    // 300 ft above Mount Diablo's 3,847 ft summit.
    expect(aglToMsl(feetToMetres(300), feetToMetres(3847))).toBeCloseTo(feetToMetres(4147))
  })
})
