import { Navigate, type RouteObject } from 'react-router';
export const paymentOwnerRoutes: RouteObject[] = [
  {
    path: 'payments/membership/:id/history',
    lazy: async () => ({
      Component: (await import('./pages/MembershipPaymentHistoryPage'))
        .MembershipPaymentHistoryPage,
    }),
  },
  {
    path: 'payments',
    lazy: async () => ({
      Component: (await import('./pages/TransactionHistoryPage')).TransactionHistoryPage,
    }),
  },
  {
    path: 'payments/membership/:id',
    lazy: async () => ({
      Component: (await import('./pages/ScopedPaymentPage')).ScopedPaymentPage,
    }),
  },
];
export const paymentAssociationRoutes: RouteObject[] = [
  {
    path: 'billing/reconciliation',
    element: <Navigate to="/association/billing" replace />,
  },
  {
    path: 'billing/subscription-invoices/:id',
    lazy: async () => {
      const { InvoiceDetailPage } = await import('./pages/BillingPages');
      return { Component: () => <InvoiceDetailPage payer /> };
    },
  },
  {
    path: 'billing',
    lazy: async () => ({
      Component: (await import('./pages/AssociationFinancePage')).AssociationFinancePage,
    }),
  },
  {
    path: 'billing/receiving',
    element: <Navigate to="/association/billing?tab=receiving" replace />,
  },
  {
    path: 'billing/invoices/:id',
    lazy: async () => ({ Component: (await import('./pages/BillingPages')).InvoiceDetailPage }),
  },
];
