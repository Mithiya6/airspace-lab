import { MAP_HEX } from '../../map/palette.ts'

export const AIRPORT_HEX = MAP_HEX.airport
export const AIRPORT_LABEL_HEX = MAP_HEX.airportLabel

export const AIRPORT_ICON_ATLAS_PX = 64
export const AIRPORT_ICON_SIZE_PX = 16
// Closed airfields keep the same shape at lower opacity so kind stays readable.
export const AIRPORT_CLOSED_OPACITY = 0.55

// Invisible hit target is larger than the drawn mark so a phone tap still lands.
export const AIRPORT_HIT_RADIUS_PX = 14

// Show idents once the view is tight enough that labels won't pile up (~metro zoom).
export const AIRPORT_LABEL_MAX_SPAN_DEG = 0.55
