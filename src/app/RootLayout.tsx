import { Outlet } from 'react-router'

export function RootLayout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-slate-900"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <p className="text-lg font-semibold">Airspace Lab</p>
      </header>
      <main id="main" tabIndex={-1} className="px-4 py-6">
        <Outlet />
      </main>
    </>
  )
}
