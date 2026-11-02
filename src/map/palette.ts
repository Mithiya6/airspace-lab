import type { Color } from '@deck.gl/core'

export const MAP_HEX = {
  aircraft: '#facc15',
  aircraftOutline: '#0b0b0d',
  selection: '#38bdf8',
  // One hue fading with altitude: low aircraft, the ones near drones, are the brightest.
  altitudeLow: '#facc15',
  altitudeMid: '#f2d36b',
  altitudeHigh: '#e6d9a6',
  altitudeCruise: '#d6d3c4',
  altitudeGround: '#8a8c92',
  classB: '#60a5fa',
  classCD: '#e879f9',
} as const

export function hexToRgb(hex: string): Color {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

export function hexToRgba(hex: string, alpha: number): [number, number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255, alpha]
}

export const MAP_RGB = {
  aircraftOutline: hexToRgb(MAP_HEX.aircraftOutline),
  selection: hexToRgb(MAP_HEX.selection),
} as const
