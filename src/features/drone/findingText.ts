import { metresToFeet } from '@common/units.ts'
import type { DroneFinding } from './droneCheck.ts'

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

function ft(metres: number): string {
  return `${feet.format(metresToFeet(metres))} ft`
}

export type FindingText = Readonly<{
  title: string
  detail: string
  /** True when the finding names an authorization step, so the UI can mark it. Never a verdict. */
  needsAuthorization: boolean
}>

// The copy rules (CLAUDE.md, M5a): never "allowed", "no-fly", "forbidden" or "permitted". A ceiling is what
// LAANC can authorize; a zone is a fact about authorization; the absence of a zone is not clearance.
export function findingText(finding: DroneFinding): FindingText {
  switch (finding.kind) {
    case 'laanc': {
      const { ceilingAglM, heightAglM } = finding
      if (ceilingAglM === 0) {
        return {
          title: 'LAANC cannot auto-approve here',
          detail: 'The facility map ceiling for this spot is 0 ft. Requests here need further FAA coordination.',
          needsAuthorization: true,
        }
      }
      const within = heightAglM <= ceilingAglM
      return {
        title: `LAANC can authorize up to ${ft(ceilingAglM)} AGL`,
        detail: within
          ? `${ft(heightAglM)} is within that ceiling.`
          : `${ft(heightAglM)} is above it. Requests above the ceiling need further FAA coordination.`,
        needsAuthorization: !within,
      }
    }
    case 'laanc-none':
      return {
        title: 'No facility map ceiling here',
        detail: 'This spot is outside the FAA grid, which covers the controlled airspace around airports.',
        needsAuthorization: false,
      }
    case 'airspace': {
      const { zone, heightMslM, groundMslM } = finding
      return {
        title: `${zone.ident} Class ${zone.airspaceClass}: ATC / LAANC authorization required`,
        detail: `At about ${ft(heightMslM)} MSL (ground ${ft(groundMslM)}), inside this zone's limits.`,
        needsAuthorization: true,
      }
    }
    case 'airspace-clear': {
      const { heightMslM, groundMslM } = finding
      return {
        title: 'Not inside Class B, C or D',
        detail: `At about ${ft(heightMslM)} MSL (ground ${ft(groundMslM)}). Class E, special-use airspace and TFRs are not checked, so this is not clearance to fly.`,
        needsAuthorization: false,
      }
    }
    case 'airspace-unchecked':
      return {
        title: 'Ground elevation unavailable',
        detail: 'Class B, C and D were not checked. The facility map ceiling above does not depend on it.',
        needsAuthorization: false,
      }
  }
}
