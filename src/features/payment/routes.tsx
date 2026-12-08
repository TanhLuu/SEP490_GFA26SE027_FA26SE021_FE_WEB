import { Navigate, type RouteObject } from 'react-router';
import { seoHandle } from '@/core/seo/routeSeo';
/** Where the payment provider sends the payer back; rendered inside the account's own shell. */
export const paymentReturnRoutes: RouteObject[] = ['payment/return', 'payment/cancel'].map(
  (path) => ({
    path,
    handle: seoHandle({
      title: 'Kết quả thanh toán',
      description: 'Kết quả thanh toán trên BizConnect.',
    }),
    lazy: async () => ({
      Component: (await import('./pages/PaymentReturnPage')).PaymentReturnPage,
    }),
  }),
);
paymentReturnRoutes.push(
  ...['payment/mobile/return', 'payment/mobile/cancel'].map((path) => ({
    path,
    handle: seoHandle({
      title: 'Quay lại BizConnect',
      description: 'Quay lại ứng dụng để kiểm tra kết quả thanh toán.',
    }),
    lazy: async () => ({
      Component: (await import('./pages/MobilePaymentReturnPage')).MobilePaymentReturnPage,
    }),
  })),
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
