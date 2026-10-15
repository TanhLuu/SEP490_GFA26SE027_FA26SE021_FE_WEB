import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { appRoutes } from './routes';

// React refresh preserves the router's useState. Route/layout changes must instead reload
// the development page so it cannot keep an outdated route tree after a source update.
if (import.meta.hot) {
  import.meta.hot.accept('./routes', () => window.location.reload());
}

export function AppRouter() {
  // Created once per mounted app so tests and HMR do not share router instances.
  const [router] = useState(() => createBrowserRouter(appRoutes));
  return <RouterProvider router={router} />;
}
