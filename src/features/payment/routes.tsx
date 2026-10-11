import type { RouteObject } from 'react-router';
export const paymentOwnerRoutes: RouteObject[] = [
  {
    path: 'payments',
    lazy: async () => {
      const { MembershipListPage } = await import('@/features/membership/pages/MembershipLists');
      return { Component: () => <MembershipListPage payments /> };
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
    path: 'billing/fee-rules',
    lazy: async () => ({ Component: (await import('./pages/BillingPages')).BillingCatalogPage }),
  },
  {
    path: 'billing/receiving',
    lazy: async () => {
      const { BillingCatalogPage } = await import('./pages/BillingPages');
      return { Component: () => <BillingCatalogPage configuration /> };
    },
  },
  {
    path: 'billing/invoices/:id',
    lazy: async () => ({ Component: (await import('./pages/BillingPages')).InvoiceDetailPage }),
  },
];
