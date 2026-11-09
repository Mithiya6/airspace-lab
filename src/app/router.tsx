import { createBrowserRouter } from 'react-router'
import { RootLayout } from './RootLayout.tsx'
import { RouteError } from './RouteError.tsx'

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
