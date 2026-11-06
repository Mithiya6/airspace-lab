import type { Restriction } from '@common/restrictions.ts'
import { metresToFeet } from '@common/units.ts'
import type { DroneFinding } from './droneCheck.ts'

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const MAX_PERIODS_SHOWN = 3

function ft(metres: number): string {
  return `${feet.format(metresToFeet(metres))} ft`
}

function limit({ reference, altitudeM }: { reference: 'AGL' | 'MSL' | 'STD'; altitudeM: number }): string {
  return reference === 'STD' ? `FL${Math.round(metresToFeet(altitudeM) / 100)}` : `${ft(altitudeM)} ${reference}`
}

function limitsText({ floor, ceiling }: Restriction): string {
  const from = floor.reference === 'SFC' ? 'Surface' : limit(floor)
  if (ceiling === null) return `${from} and above`
  return `${from} to ${ceiling.inclusive ? '' : 'just below '}${limit(ceiling)}`
}

type Period = Extract<Restriction['schedule'], { type: 'window' }>['periods'][number]

function periodText({ from, to, daily }: Period): string {
  const format = daily ? date : dateTime
  const span =
    from && to
      ? `${format.format(new Date(from))} – ${format.format(new Date(to))}`
      : from
        ? `from ${format.format(new Date(from))}`
        : to
          ? `until ${format.format(new Date(to))}`
          : 'no end date published'
  return daily ? `${span}, daily ${daily.start}–${daily.end} UTC` : from || to ? `${span} UTC` : span
}

function scheduleText({ schedule }: Restriction): string {
  switch (schedule.type) {
    case 'continuous':
      return 'Continuous.'
    case 'part-time':
      return schedule.text ? `Times of use: ${schedule.text}.` : 'Part-time; when it is active is not in this data.'
    case 'event':
      return 'From 1 hour before to 1 hour after covered events; event times are not in this data.'
    case 'window': {
      const shown = schedule.periods.slice(0, MAX_PERIODS_SHOWN).map(periodText)
      const more = schedule.periods.length - shown.length
      return `Published: ${shown.join('; ')}${more > 0 ? `; and ${more} more` : ''}.`
    }
  }
}

// FAA special-use airspace types. P is named by its letter: "prohibited" would read as this app's verdict.
const SUA_LABEL: Record<Extract<Restriction, { kind: 'sua' }>['suaType'], { label: string; authorization: boolean }> = {
  A: { label: 'alert area', authorization: false },
  D: { label: 'danger area', authorization: false },
  MOA: { label: 'military operations area', authorization: false },
  P: { label: 'type P area', authorization: true },
  R: { label: 'restricted area', authorization: true },
  W: { label: 'warning area', authorization: false },
}

const UNKNOWN_HEIGHT = ' Ground height unavailable, so whether this height is inside its limits is not known.'

function restrictionText(restriction: Restriction, fit: 'inside' | 'unknown'): FindingText {
  const suffix = fit === 'unknown' ? UNKNOWN_HEIGHT : ''
  const limits = limitsText(restriction)
  switch (restriction.kind) {
    case 'tfr':
      return {
        title: `TFR ${restriction.notamId}: ${restriction.name}`,
        detail: `${limits}. ${scheduleText(restriction)} Check the NOTAM for exact times and conditions.${suffix}`,
        needsAuthorization: true,
      }
    case 'stadium':
      return {
        title: `${restriction.name}: stadium TFR during events`,
        detail: `${limits} within 3 NM. ${scheduleText(restriction)}${suffix}`,
        needsAuthorization: true,
      }
    case 'security':
      return {
        title: `${restriction.name}: national security UAS restriction`,
        detail: `${limits}. ${scheduleText(restriction)}${suffix}`,
        needsAuthorization: true,
      }
    case 'sua': {
      const { label, authorization } = SUA_LABEL[restriction.suaType]
      return {
        title: `${restriction.name}: ${label}`,
        detail: `${limits}. ${scheduleText(restriction)}${suffix}`,
        needsAuthorization: authorization,
      }
    }
  }
}

export type FindingText = Readonly<{
  title: string
  detail: string
  needsAuthorization: boolean
  pending?: boolean
}>

function waiting(title: string): FindingText {
  return { title, detail: '', needsAuthorization: false, pending: true }
}

// Never "allowed", "no-fly", "forbidden" or "permitted": a ceiling is what LAANC can authorize, not clearance.
export function findingText(finding: DroneFinding): FindingText {
  switch (finding.kind) {
    case 'grid-pending':
      return waiting('Loading the facility map…')
    case 'grid-unavailable':
      return {
        title: 'Facility map unavailable, so the LAANC ceiling is not shown.',
        detail: '',
        needsAuthorization: false,
      }
    case 'ground-pending':
      return waiting('Checking ground height…')
    case 'restrictions-pending':
      return waiting('Checking TFRs and restrictions…')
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
        detail: `At about ${ft(heightMslM)} MSL (ground ${ft(groundMslM)}). Class E is not checked, so this is not clearance to fly.`,
        needsAuthorization: false,
      }
    }
    case 'airspace-unchecked':
      return {
        title: 'Ground elevation unavailable',
        detail: 'Class B, C and D were not checked. The facility map ceiling above does not depend on it.',
        needsAuthorization: false,
      }
    case 'airspace-pending':
      return waiting('Loading Class B, C and D…')
    case 'airspace-unavailable':
      return {
        title: 'Airspace data unavailable',
        detail: 'Class B, C and D were not checked.',
        needsAuthorization: false,
      }
    case 'outside-region':
      return {
        title: `Outside the ${finding.regionName} data`,
        detail: 'Nothing was checked at this point: this app only loads FAA data for that region.',
        needsAuthorization: false,
      }
    case 'restriction':
      return restrictionText(finding.restriction, finding.fit)
    case 'restrictions-unavailable':
      return finding.source === 'tfrs'
        ? {
            title: 'TFRs unavailable',
            detail: 'The FAA TFR feed did not answer, so TFRs were not checked. Check the FAA before flying.',
            needsAuthorization: false,
          }
        : {
            title: 'Charted restrictions unavailable',
            detail: 'Stadiums, security areas and special-use airspace were not checked.',
            needsAuthorization: false,
          }
    case 'restrictions-clear':
      return {
        title: 'No TFR or charted restriction here',
        detail: 'None at this height in the FAA data on the map; TFRs come from an unofficial feed. Not clearance to fly.',
        needsAuthorization: false,
      }
  }
}
