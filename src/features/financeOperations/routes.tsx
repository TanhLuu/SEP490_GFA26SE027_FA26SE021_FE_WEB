import { Navigate, type RouteObject } from 'react-router';

export const financeOperationsRoutes: RouteObject[] = [
  {
    path: 'finance/associations/:tenantId/invoices',
    lazy: async () => ({
      Component: (await import('./pages/AssociationInvoicesPage')).AssociationInvoicesPage,
    }),
  },
  {
    path: 'finance',
    element: <Navigate to="/admin/finance/invoices" replace />,
  },
  {
    path: 'finance/invoices',
    lazy: async () => ({
      Component: (await import('./pages/FinanceInvoicesPage')).FinanceInvoicesPage,
    }),
  },
  {
    path: 'finance/invoices/:id',
    lazy: async () => ({
      Component: (await import('./pages/FinanceInvoiceDetailPage')).FinanceInvoiceDetailPage,
    }),
  },
  {
    path: 'finance/payment-channels',
    lazy: async () => ({
      Component: (await import('./pages/PaymentChannelsPage')).PaymentChannelsPage,
    }),
  },
];
