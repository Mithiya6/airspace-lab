import type { Color } from '@deck.gl/core'

export const MAP_HEX = {
  aircraft: '#facc15',
  aircraftOutline: '#0b1220',
  selection: '#38bdf8',
} as const

function hexToRgb(hex: string): Color {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

export const MAP_RGB = {
  aircraft: hexToRgb(MAP_HEX.aircraft),
  aircraftOutline: hexToRgb(MAP_HEX.aircraftOutline),
  selection: hexToRgb(MAP_HEX.selection),
} as const
