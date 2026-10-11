import type { RouteObject } from 'react-router';
export const financeOperationsRoutes: RouteObject[] = [
  {
    path: 'finance/invoices',
    lazy: async () => {
      const { InvoiceListPage } = await import('@/features/payment/pages/BillingPages');
      return { Component: () => <InvoiceListPage platform /> };
    },
  },
  {
    path: 'finance/invoices/:id',
    lazy: async () => {
      const { InvoiceDetailPage } = await import('@/features/payment/pages/BillingPages');
      return { Component: () => <InvoiceDetailPage platform /> };
    },
  },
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
