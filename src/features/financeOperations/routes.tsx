import type { RouteObject } from 'react-router';
export const financeOperationsRoutes: RouteObject[] = [
  {
    path: 'finance/reconciliation',
    lazy: async () => ({
      Component: (await import('./pages/ReconciliationPages')).ReconciliationOverviewPage,
    }),
  },
  {
    path: 'finance/reconciliation/:batchId',
    lazy: async () => ({
      Component: (await import('./pages/ReconciliationPages')).ReconciliationDetailPage,
    }),
  },
  {
    path: 'finance/delivery',
    lazy: async () => ({
      Component: (await import('./pages/DeliveryRecoveryPage')).DeliveryRecoveryPage,
    }),
  },
];
