import { HealthResponse } from '@contracts/health.ts'
import { useQuery } from '@tanstack/react-query'

async function fetchHealth(signal: AbortSignal): Promise<HealthResponse> {
  const res = await fetch('/api/health', { signal })
  if (!res.ok) throw new Error(`Health check failed: HTTP ${res.status}`)
  // Validate at the boundary: a malformed response fails here, not deep in the UI.
  return HealthResponse.parse(await res.json())
}

/** Smoke check that the client → Vite proxy → BFF path works. */
export function ApiStatus() {
  const { isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
  })

  const text = isPending ? 'Checking…' : isError ? 'Unavailable' : 'Online'

  return (
    <p role="status">
      API: <span className={isError ? 'text-red-700 dark:text-red-400' : undefined}>{text}</span>
    </p>
  )
}
