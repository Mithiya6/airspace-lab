import { SEARCH_INPUT_CLASS, SearchIcon } from '../../features/traffic/searchField.tsx'

// Kept out of DashboardSearch.tsx so the React Aria ComboBox stays in its lazy chunk.
export function DashboardSearchPlaceholder() {
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <SearchIcon />
      <input
        disabled
        aria-label="Search aircraft or airports (loading)"
        placeholder="Search…"
        className={SEARCH_INPUT_CLASS}
      />
    </div>
  )
}
