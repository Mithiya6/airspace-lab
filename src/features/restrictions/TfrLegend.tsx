import { activeRegion } from '../../shared/config/region.ts'
import { RESTRICTION_HEX } from './style.ts'
import { useTfrs } from './useRestrictions.ts'

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

// The same 45° lines as the map, at the swatch's size.
const HATCH = `repeating-linear-gradient(-45deg, ${RESTRICTION_HEX} 0 1.5px, transparent 1.5px 5px)`

export function TfrLegend() {
  const { data, isPending, isError, dataUpdatedAt } = useTfrs({ enabled: true })
  const count = data?.restrictions.length ?? 0

  let status: string
  if (isPending) {
    status = 'Checking for TFRs…'
  } else if (isError) {
    // Never "no TFRs": a failed feed is not an empty list.
    status = 'TFRs unavailable. Check the FAA before flying.'
  } else if (count === 0) {
    status = `No TFRs published for ${activeRegion.name}.`
  } else {
    status = `${count} TFR ${count === 1 ? 'area' : 'areas'} published for ${activeRegion.name}.`
  }

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="size-3.5 shrink-0 rounded-[3px] border-2"
          style={{ borderColor: RESTRICTION_HEX, backgroundImage: HATCH }}
        />
        <figcaption>Temporary flight restriction</figcaption>
      </div>
      <p role="status" className={isError ? 'm-0 text-xs text-danger' : 'm-0 text-xs text-fg-muted'}>
        {status}
      </p>
      <p className="m-0 text-xs text-fg-faint">
        From tfr.faa.gov, an unofficial feed{data && `, checked ${time.format(dataUpdatedAt)}`}. Includes
        upcoming TFRs.
      </p>
    </figure>
  )
}
