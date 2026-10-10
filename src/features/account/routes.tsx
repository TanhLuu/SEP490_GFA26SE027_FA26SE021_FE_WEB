import type { RouteObject } from 'react-router';
import { accountPaths } from './accountPaths';
import { AccountAreaLayout } from './pages/AccountAreaLayout';
import { AccountLayout } from './pages/AccountLayout';
import { ProfilePage } from './pages/ProfilePage';
import { SecurityPage } from './pages/SecurityPage';
import { SessionsPage } from './pages/SessionsPage';

/**
 * Authenticated self-service routes; wrapped in AccountAreaLayout so the workspace
 * sidebar is retained according to the user's role.
 */
export const accountRoutes: RouteObject[] = [
  {
    element: <AccountAreaLayout />,
    children: [
      {
        path: accountPaths.home,
        element: <AccountLayout />,
        children: [
          { index: true, element: <ProfilePage /> },
          { path: 'security', element: <SecurityPage /> },
          { path: 'sessions', element: <SessionsPage /> },
        ],
      },
    ],
  },
];
