import { isRouteErrorResponse, useRouteError } from 'react-router'

/** Shown by the router when a page fails to load or render. */
export function RouteError() {
  const error = useRouteError()
  const isNotFound = isRouteErrorResponse(error) && error.status === 404

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">{isNotFound ? 'Page not found' : 'Something went wrong'}</h1>
      <p className="text-fg-muted">
        {isNotFound ? 'This page doesn’t exist.' : 'The page failed to load. Reloading usually fixes it.'}
      </p>
      <div className="flex gap-3">
        <a href="/" className="rounded-control bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-hover">
          Go to dashboard
        </a>
        {!isNotFound && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-control border border-control px-4 py-2 hover:bg-raised"
          >
            Reload
          </button>
        )}
      </div>
    </main>
  )
}
