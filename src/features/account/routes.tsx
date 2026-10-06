import type { RouteObject } from 'react-router';
import { accountPaths } from './accountPaths';
import { AccountPage } from './pages/AccountPage';

/** Authenticated self-service routes; the app router wraps them in the authentication guard. */
export const accountRoutes: RouteObject[] = [{ path: accountPaths.home, element: <AccountPage /> }];
