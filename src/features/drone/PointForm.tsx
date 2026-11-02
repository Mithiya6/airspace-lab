import type { LngLat } from '@common/geo.ts'
import { type FormEvent, useId, useState } from 'react'
import { activeRegion } from '../../shared/config/region.ts'
import { Button } from '../../shared/ui/Button.tsx'

type PointFormProps = Readonly<{
  onCheck: (point: LngLat) => void
}>

const inputClass =
  'h-9 w-full min-w-0 rounded-control border border-control bg-canvas px-2.5 text-fg placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-focus'

/**
 * The keyboard path to the drone check: a map click is mouse-only, so a place can also be typed in.
 * Accepts the region's own bounds only, which is all the data covers.
 */
export function PointForm({ onCheck }: PointFormProps) {
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [error, setError] = useState<string | null>(null)
  const latId = useId()
  const lngId = useId()
  const errorId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const point: LngLat = [Number(lng), Number(lat)]
    const [[west, south], [east, north]] = activeRegion.dataBounds
    if (lat.trim() === '' || lng.trim() === '' || !point.every(Number.isFinite)) {
      setError('Enter latitude and longitude as decimal degrees, e.g. 37.6213 and -122.3790.')
    } else if (point[0] < west || point[0] > east || point[1] < south || point[1] > north) {
      setError(`That point is outside the ${activeRegion.name} data.`)
    } else {
      setError(null)
      onCheck(point)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby="point-heading" className="flex flex-col gap-2">
      <h3 id="point-heading" className="text-sm font-semibold">
        Check a point
      </h3>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={latId} className="text-xs text-fg-muted">
            Latitude
          </label>
          <input
            id={latId}
            inputMode="decimal"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="37.6213"
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error !== null}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={lngId} className="text-xs text-fg-muted">
            Longitude
          </label>
          <input
            id={lngId}
            inputMode="decimal"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="-122.3790"
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error !== null}
            className={inputClass}
          />
        </div>
      </div>
      {error && (
        <p id={errorId} role="alert" className="m-0 text-xs text-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="h-9 self-start">
        Check this point
      </Button>
      <p className="m-0 text-xs text-fg-faint">Or click anywhere on the map.</p>
    </form>
  )
}
