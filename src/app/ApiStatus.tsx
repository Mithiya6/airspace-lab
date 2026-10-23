import { useQuery } from '@tanstack/react-query'
import { getHealth, healthKeys } from '../api/health/getHealth.ts'

/** Smoke check that the client → Vite proxy → BFF path works. */
export function ApiStatus() {
  const { isPending, isError } = useQuery({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) => getHealth(signal),
  })

  const text = isPending ? 'Checking…' : isError ? 'Unavailable' : 'Online'

  return (
    <p role="status">
      API: <span className={isError ? 'text-danger' : undefined}>{text}</span>
    </p>
  )
}
