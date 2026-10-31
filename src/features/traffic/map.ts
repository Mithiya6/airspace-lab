// Separate entry so deck.gl stays in the lazy map chunk instead of every chunk that imports index.ts.
export { type AircraftHover, createAircraftLayers } from './aircraftLayers.ts'
