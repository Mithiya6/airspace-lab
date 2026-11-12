import { describe, expect, it } from 'vitest'
import { type Bounds, isInBounds } from './geo.ts'

const BOUNDS: Bounds = [
  [-123, 37],
  [-122, 38],
]

describe('isInBounds', () => {
  it('includes the inside and the edges', () => {
    expect(isInBounds([-122.5, 37.5], BOUNDS)).toBe(true)
    expect(isInBounds([-123, 37], BOUNDS)).toBe(true)
    expect(isInBounds([-122, 38], BOUNDS)).toBe(true)
  })

  it('excludes a point past any one side', () => {
    expect(isInBounds([-123.1, 37.5], BOUNDS)).toBe(false)
    expect(isInBounds([-121.9, 37.5], BOUNDS)).toBe(false)
    expect(isInBounds([-122.5, 36.9], BOUNDS)).toBe(false)
    expect(isInBounds([-122.5, 38.1], BOUNDS)).toBe(false)
  })
})
