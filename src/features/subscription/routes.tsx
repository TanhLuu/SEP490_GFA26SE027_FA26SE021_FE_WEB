import type { RouteObject } from 'react-router';
import { PlatformPackagePage } from './pages/PlatformPackagePage';
import { SubscriptionDetailPage } from './pages/SubscriptionDetailPage';

/** Children of the `/association` area: the association's platform package and its terms. */
export const subscriptionAssociationRoutes: RouteObject[] = [
  { path: 'subscription', element: <PlatformPackagePage /> },
  { path: 'subscription/:subscriptionId', element: <SubscriptionDetailPage /> },
];
