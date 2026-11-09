import type { Aircraft } from '@common/aircraft.ts'

export function countByState(aircraft: readonly Aircraft[]) {
  let onGround = 0
  let airborne = 0
  let noAltitude = 0
  for (const a of aircraft) {
    if (a.onGround) onGround++
    else if (a.altitudeM === null) noAltitude++
    else airborne++
  }
  return { onGround, airborne, noAltitude }
}
