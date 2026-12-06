import { Navigate, redirect, type RouteObject } from 'react-router';
import { seoHandle } from '@/core/seo/routeSeo';
export const companyPublicRoutes: RouteObject[] = [
  {
    path: '/public/companies/:id',
    handle: seoHandle('page'),
    lazy: async () => ({
      Component: (await import('./pages/PublicCompanyPage')).PublicCompanyPage,
    }),
  },
];
export const companyAdminRoutes: RouteObject[] = [
  {
    path: 'registration-document-types',
    lazy: async () => ({
      Component: (await import('./pages/DocumentTypeCatalogPage')).DocumentTypeCatalogPage,
    }),
  },
  {
    path: 'industries',
    lazy: async () => ({
      Component: (await import('./pages/IndustryCatalogPage')).IndustryCatalogPage,
    }),
  },
  {
    path: 'companies',
    lazy: async () => ({
      Component: (await import('./pages/AdminCompaniesPage')).AdminCompaniesPage,
    }),
  },
  {
    path: 'companies/:companyId',
    lazy: async () => ({
      Component: (await import('./pages/AdminCompanyDetailPage')).AdminCompanyDetailPage,
    }),
  },
  {
    path: 'company-registrations',
    element: <Navigate to="/admin/companies?tab=registrations" replace />,
  },
  {
    path: 'companies/registrations/:id',
    lazy: async () => ({
      Component: (await import('./pages/AdminCompanyDetailPage')).AdminCompanyDetailPage,
    }),
  },
  {
    path: 'company-registrations/:id',
    loader: ({ params }) =>
      redirect(`/admin/companies/registrations/${encodeURIComponent(params.id ?? '')}`),
  },
];
