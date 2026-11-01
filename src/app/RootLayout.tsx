import { Outlet } from 'react-router'

export function RootLayout() {
  return (
    <div className="h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-30 focus:rounded-control focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <main id="main" tabIndex={-1} className="h-full">
        <Outlet />
      </main>
    </div>
  )
}
