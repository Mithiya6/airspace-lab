import { createBrowserRouter } from 'react-router'
import { RootLayout } from './RootLayout.tsx'
import { RouteError } from './RouteError.tsx'

// Each page is its own chunk, loaded by the router before rendering.
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    ErrorBoundary: RouteError,
    HydrateFallback: () => <p role="status">Loading…</p>,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./dashboard/DashboardPage.tsx')).default }),
      },
    ],
  },
])
