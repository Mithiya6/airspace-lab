import { Search } from 'lucide-react'

// Shared by the real search and its loading placeholder, so the toolbar doesn't shift when it loads.
export const SEARCH_INPUT_CLASS =
  'h-11 w-full rounded-control bg-transparent ps-9 pe-3 text-sm text-fg outline-none placeholder:text-fg-muted hover:bg-raised data-focus-visible:outline-2 data-focus-visible:outline-focus disabled:hover:bg-transparent'
// Short enough to fit the toolbar at every width; the dropdown shows what matched.
export const SEARCH_PLACEHOLDER = 'Search aircraft'

export function SearchIcon() {
  return <Search aria-hidden="true" size={16} className="pointer-events-none absolute start-3 text-fg-muted" />
}

export function AircraftSearchPlaceholder() {
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <SearchIcon />
      <input disabled aria-label="Search aircraft (loading)" placeholder={SEARCH_PLACEHOLDER} className={SEARCH_INPUT_CLASS} />
    </div>
  )
}
