import { Navigate, type RouteObject } from 'react-router';
export const paymentOwnerRoutes: RouteObject[] = [
  {
    path: 'payments',
    lazy: async () => ({
      Component: (await import('./pages/TransactionHistoryPage')).TransactionHistoryPage,
    }),
  },
];
/** Where the payment provider sends the payer back; rendered inside the account's own shell. */
export const paymentReturnRoutes: RouteObject[] = ['payment/return', 'payment/cancel'].map(
  (path) => ({
    path,
    lazy: async () => ({
      Component: (await import('./pages/PaymentReturnPage')).PaymentReturnPage,
    }),
  }),
);
export const paymentAssociationRoutes: RouteObject[] = [
  {
    path: 'billing/reconciliation',
    element: <Navigate to="/association/billing" replace />,
  },
  {
    path: 'billing/subscription-invoices/:id',
    lazy: async () => {
      const { InvoiceDetailPage } = await import('./pages/InvoiceDetailPage');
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
    lazy: async () => ({
      Component: (await import('./pages/InvoiceDetailPage')).InvoiceDetailPage,
    }),
  },
];
