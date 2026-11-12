import type { Airport } from '@common/airports.ts'
import { MAP_HEX } from '../../map/palette.ts'
import { AIRPORT_CLOSED_OPACITY, AIRPORT_HEX, AIRPORT_ICON_ATLAS_PX } from './style.ts'

type DeckIcon = {
  id: string
  url: string
  width: number
  height: number
  mask: false
}

function svgIcon(id: string, body: string): DeckIcon {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${AIRPORT_ICON_ATLAS_PX}" height="${AIRPORT_ICON_ATLAS_PX}" viewBox="0 0 64 64">` +
    body +
    `</svg>`
  return {
    id,
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    width: AIRPORT_ICON_ATLAS_PX,
    height: AIRPORT_ICON_ATLAS_PX,
    mask: false,
  }
}

function paint(opacity: number): string {
  return `fill="${AIRPORT_HEX}" fill-opacity="${opacity}" stroke="${MAP_HEX.aircraftOutline}" stroke-width="1.5" stroke-linejoin="round" stroke-opacity="${opacity}"`
}

function chartCross(opacity: number): DeckIcon {
  return svgIcon(`airport-cross-${opacity}`, [
    `<g ${paint(opacity)}>`,
    `<circle cx="32" cy="32" r="9"/>`,
    `<rect x="29" y="6" width="6" height="14" rx="1"/>`,
    `<rect x="29" y="44" width="6" height="14" rx="1"/>`,
    `<rect x="6" y="29" width="14" height="6" rx="1"/>`,
    `<rect x="44" y="29" width="14" height="6" rx="1"/>`,
    `</g>`,
  ].join(''))
}

function heliportH(opacity: number): DeckIcon {
  return svgIcon(`airport-heliport-${opacity}`, [
    `<circle cx="32" cy="32" r="18" fill="none" stroke="${AIRPORT_HEX}" stroke-width="3" stroke-opacity="${opacity}"/>`,
    `<text x="32" y="39" text-anchor="middle" font-family="Public Sans, system-ui, sans-serif" font-size="24" font-weight="700" fill="${AIRPORT_HEX}" fill-opacity="${opacity}">H</text>`,
  ].join(''))
}

function seaplaneWave(opacity: number): DeckIcon {
  return svgIcon(`airport-seaplane-${opacity}`, [
    `<g ${paint(opacity)}>`,
    `<circle cx="32" cy="26" r="11"/>`,
    `<path d="M12 44 C18 38, 24 50, 32 44 C40 38, 46 50, 52 44" fill="none" stroke="${AIRPORT_HEX}" stroke-width="3" stroke-linecap="round" stroke-opacity="${opacity}"/>`,
    `<path d="M16 52 C22 46, 28 58, 36 52 C42 48, 46 54, 50 52" fill="none" stroke="${AIRPORT_HEX}" stroke-width="2.5" stroke-linecap="round" stroke-opacity="${opacity}"/>`,
    `</g>`,
  ].join(''))
}

const OPEN = 1
const CLOSED = AIRPORT_CLOSED_OPACITY

const ICONS: Record<Airport['kind'], { open: DeckIcon; closed: DeckIcon }> = {
  airport: { open: chartCross(OPEN), closed: chartCross(CLOSED) },
  heliport: { open: heliportH(OPEN), closed: heliportH(CLOSED) },
  seaplane: { open: seaplaneWave(OPEN), closed: seaplaneWave(CLOSED) },
}

export function airportDeckIcon(airport: Airport): DeckIcon {
  return ICONS[airport.kind][airport.operational ? 'open' : 'closed']
}
