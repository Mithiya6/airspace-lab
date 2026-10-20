import { QueryClient } from '@tanstack/react-query'

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Server state is polled explicitly per query; avoid surprise refetches on focus.
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  })
}
