import { describe, expect, it } from 'vitest'
import { effectiveDate, toCellList, toIsoDate } from './normalise.ts'

// A real San Carlos cell: its centre, as the FAA layer reports it.
const raw = (attributes: Record<string, unknown> = {}) => ({
  attributes: { CEILING: 50, UNIT: 'Feet', MAP_EFF: '10/29/2026', LATITUDE: 37.51250615, LONGITUDE: -122.25418226, ...attributes },
})

describe('toCellList', () => {
  it('turns a cell centre into the south-west corner the FAA geometry has, and feet into metres', () => {
    const [cell] = toCellList([raw()])

    expect(cell?.southWest).toEqual([-122.25835, 37.50834])
    expect(cell?.ceilingAglM).toBeCloseTo(15.24)
  })

  it('keeps a 0 ft cell, where LAANC cannot auto-approve', () => {
    expect(toCellList([raw({ CEILING: 0 })])[0]?.ceilingAglM).toBe(0)
  })

  it.each([
    ['metres instead of feet', { UNIT: 'Meters' }],
    ['a missing ceiling', { CEILING: null }],
    ['a ceiling above 400 ft', { CEILING: 500 }],
    ['a missing centre', { LATITUDE: null }],
  ])('skips %s', (_label, attributes) => {
    expect(toCellList([raw(attributes)])).toEqual([])
  })

  it('drops malformed items and keeps the rest', () => {
    expect(toCellList([raw(), { hello: 'world' }, null])).toHaveLength(1)
  })
})

describe('dates', () => {
  it('converts the FAA’s month/day/year to ISO, and nothing else', () => {
    expect(toIsoDate('10/29/2026')).toBe('2026-10-29')
    expect(toIsoDate('1/5/2027')).toBe('2027-01-05')
    expect(toIsoDate('2026-10-29')).toBeNull()
    expect(toIsoDate(null)).toBeNull()
  })

  it('takes the effective date most cells carry', () => {
    const items = [raw(), raw(), raw({ MAP_EFF: '9/3/2026' })]
    expect(effectiveDate(items)).toBe('2026-10-29')
  })
})
