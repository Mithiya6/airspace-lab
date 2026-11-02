import { useNow } from '../../shared/hooks/useNow.ts'
import { formatAge } from './format.ts'
import { useTraffic } from './useTraffic.ts'

const notice = 'rounded-full border border-line bg-surface px-2.5 py-0.5'
// Three missed polls. Measured from the data's own timestamp, so an upstream that answers with old data
// counts as stale too, not only a failed request.
const STALE_AFTER_MS = 30_000

// Quiet while the data is live and fresh: the map is the status. It speaks only when the traffic is not
// what it seems (stale or demo data) or not arriving. The data credit lives in the map's attribution.
// Not a live region on purpose: it would be announced on every poll.
export function TrafficStatus() {
  const { data, isError, dataUpdatedAt } = useTraffic()
  const now = useNow(5000)

  if (isError && !data) return <p className={`${notice} text-danger`}>Traffic unavailable</p>
  if (!data) return null

  // `now` ticks every 5 s, so it can be older than the data's arrival; never measure from before that.
  const age = Math.max(now, dataUpdatedAt) - Date.parse(data.time)
  if (isError) return <p className={`${notice} text-danger`}>Traffic update failed, showing data {formatAge(age)} old</p>
  if (age > STALE_AFTER_MS) return <p className={`${notice} text-warn-fg`}>Traffic delayed: data {formatAge(age)} old</p>
  if (data.source === 'fixture') return <p className={notice}>Demo data</p>
  return null
}
