import { createBrowserRouter } from 'react-router'
import { RootLayout } from './RootLayout.tsx'

// Route-level code splitting via the router's own `lazy`: each page is its own chunk,
// and the router can start loading it before rendering (React.lazy only starts on render).
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    HydrateFallback: () => <p role="status">Loading…</p>,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./HomePage.tsx')).default }),
      },
    ],
  },
])
