export type LoadState<T> =
  | { readonly status: 'pending' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly data: T }

type QueryLike<T> = Readonly<{
  isPending: boolean
  isError: boolean
  data: T | undefined
}>

export function loadState<T>(query: QueryLike<T>): LoadState<T>
export function loadState<T, U>(query: QueryLike<T>, pick: (data: T) => U): LoadState<U>
export function loadState<T, U>(query: QueryLike<T>, pick?: (data: T) => U): LoadState<T | U> {
  if (query.isPending) return { status: 'pending' }
  // A failed refetch is unavailable even if older data is still cached.
  if (query.isError || query.data === undefined) return { status: 'error' }
  return { status: 'ready', data: pick ? pick(query.data) : query.data }
}
