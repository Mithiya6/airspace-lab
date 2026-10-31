import { useTraffic } from './useTraffic.ts'

// Not a live region on purpose: the count changes every poll and would be announced non-stop.
export function TrafficStatus() {
  const { data, isPending, isError } = useTraffic()

  if (isPending) return <p>Loading traffic…</p>
  if (isError && !data) return <p className="text-danger">Traffic unavailable</p>

  return (
    <p>
      {data.aircraft.length.toLocaleString()} aircraft ·{' '}
      {data.source === 'fixture' ? (
        'Demo data'
      ) : (
        <>
          Data:{' '}
          <a href="https://adsb.lol" target="_blank" rel="noreferrer" className="underline hover:text-fg">
            adsb.lol
          </a>{' '}
          (ODbL)
        </>
      )}
      {isError && <span className="text-danger"> · update failed</span>}
    </p>
  )
}
