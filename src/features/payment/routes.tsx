import type { RouteObject } from 'react-router';
export const paymentOwnerRoutes: RouteObject[] = [
  {
    path: 'payments',
    lazy: async () => {
      const { MembershipPaymentsPage } =
        await import('@/features/membership/pages/MembershipLists');
      return { Component: () => <MembershipPaymentsPage /> };
    },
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
    path: 'billing/subscription-invoices/:id',
    lazy: async () => {
      const { InvoiceDetailPage } = await import('./pages/BillingPages');
      return { Component: () => <InvoiceDetailPage payer /> };
    },
  },
  {
    path: 'billing',
    lazy: async () => ({ Component: (await import('./pages/BillingPages')).InvoiceListPage }),
  },
  {
    path: 'billing/receiving',
    lazy: async () => {
      const { BillingCatalogPage } = await import('./pages/BillingPages');
      return { Component: () => <BillingCatalogPage /> };
    },
  },
  {
    path: 'billing/invoices/:id',
    lazy: async () => ({ Component: (await import('./pages/BillingPages')).InvoiceDetailPage }),
  },
];
