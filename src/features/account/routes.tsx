import type { RouteObject } from 'react-router';
import { accountPaths } from './accountPaths';
import { AccountLayout } from './pages/AccountLayout';
import { ProfilePage } from './pages/ProfilePage';
import { SecurityPage } from './pages/SecurityPage';
import { SessionsPage } from './pages/SessionsPage';

/**
 * Authenticated self-service routes; the app router wraps them in the authentication guard only,
 * so they work without a resolved application access context.
 */
export const accountRoutes: RouteObject[] = [
  {
    path: accountPaths.home,
    element: <AccountLayout />,
    children: [
      { index: true, element: <ProfilePage /> },
      { path: accountPaths.security, element: <SecurityPage /> },
      { path: accountPaths.sessions, element: <SessionsPage /> },
    ],
  },
];
