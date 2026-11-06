import { useNow } from '../../shared/hooks/useNow.ts'
import { formatAge } from './format.ts'
import { useTraffic } from './useTraffic.ts'

const STALE_AFTER_MS = 30_000

export function TrafficStatus() {
  const { data, isError, dataUpdatedAt } = useTraffic()
  const now = useNow(5000)

  if (isError && !data) return <p className="m-0 shrink-0 text-danger">Traffic unavailable</p>
  if (!data) return null

  const age = Math.max(now, dataUpdatedAt) - Date.parse(data.time)
  if (isError) return <p className="m-0 shrink-0 text-danger">Traffic update failed, showing data {formatAge(age)} old</p>
  if (age > STALE_AFTER_MS) return <p className="m-0 shrink-0 text-warn-fg">Traffic delayed: data {formatAge(age)} old</p>
  if (data.source === 'fixture') return <p className="m-0 shrink-0">Demo data</p>
  return null
}
