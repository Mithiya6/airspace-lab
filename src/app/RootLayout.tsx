import { Outlet } from 'react-router'
import { activeRegion } from '../shared/config/region.ts'

export function RootLayout() {
  return (
    <div className="flex h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded-control focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="flex h-(--header-h) shrink-0 items-center gap-3 border-b border-line bg-header px-4">
        <h1 className="text-base font-bold">Airspace Lab</h1>
        <span aria-hidden="true" className="text-fg-muted">
          ·
        </span>
        <p className="text-fg-muted">{activeRegion.name}</p>
      </header>
      <main id="main" tabIndex={-1} className="min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
