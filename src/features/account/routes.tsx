import type { RouteObject } from 'react-router';
import { accountPaths } from './accountPaths';
import { AccountLayout } from './pages/AccountLayout';
import { ProfilePage } from './pages/ProfilePage';
import { SecurityPage } from './pages/SecurityPage';
import { SessionsPage } from './pages/SessionsPage';

/**
 * Authenticated self-service routes; the app router wraps them in AccountAreaLayout so the
 * workspace sidebar is retained according to the user's role.
 */
export const accountRoutes: RouteObject[] = [
  {
    path: accountPaths.home,
    element: <AccountLayout />,
    children: [
      { index: true, element: <ProfilePage /> },
      { path: 'security', element: <SecurityPage /> },
      { path: 'sessions', element: <SessionsPage /> },
    ],
  },
];
