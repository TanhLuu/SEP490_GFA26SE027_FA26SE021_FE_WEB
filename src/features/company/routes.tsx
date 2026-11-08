import { CompanyAccessPage, ScopeAccessPage } from './pages/CapabilityPages';
import { Navigate, redirect, type RouteObject } from 'react-router';
export const companyApplicantRoutes: RouteObject[] = [
  {
    path: '/business-registration',
    lazy: async () => ({
      Component: (await import('./pages/RegistrationPages')).RegistrationStartPage,
    }),
  },
  {
    path: '/business-registration/:id',
    lazy: async () => ({
      Component: (await import('./pages/RegistrationDetailPage')).RegistrationDetailPage,
    }),
  },
  { path: '/company-access', element: <CompanyAccessPage /> },
  { path: '/membership-access', element: <ScopeAccessPage type="TENANT" /> },
];
export const companyPublicRoutes: RouteObject[] = [
  {
    path: '/public/companies/:id',
    lazy: async () => ({ Component: (await import('./pages/CompanyPage')).PublicCompanyPage }),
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
export const companyOwnerRoutes: RouteObject[] = [
  {
    path: 'company',
    lazy: async () => ({ Component: (await import('./pages/CompanyPage')).CompanyPage }),
  },
  {
    path: 'company/industries',
    element: <Navigate to="/business/company" replace />,
  },
  {
    path: 'support',
    lazy: async () => ({
      Component: (await import('./pages/BusinessSupportPages')).BusinessSupportPage,
    }),
  },
  {
    path: 'support/:requestId',
    lazy: async () => ({
      Component: (await import('./pages/BusinessSupportPages')).BusinessSupportDetailPage,
    }),
  },
];
