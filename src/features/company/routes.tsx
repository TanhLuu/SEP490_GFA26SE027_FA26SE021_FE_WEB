import { CompanyAccessPage, ScopeAccessPage } from './pages/CapabilityPages';
import type { RouteObject } from 'react-router';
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
      Component: (await import('./pages/RegistrationPages')).RegistrationDetailPage,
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
    path: 'companies',
    lazy: async () => ({
      Component: (await import('./pages/AdminCompaniesPage')).AdminCompaniesPage,
    }),
  },
  {
    path: 'companies/:companyId',
    lazy: async () => ({
      Component: (await import('./pages/AdminCompaniesPage')).AdminCompanyDetailPage,
    }),
  },
  {
    path: 'company-registrations',
    lazy: async () => ({
      Component: (await import('./pages/RegistrationPages')).RegistrationQueuePage,
    }),
  },
  {
    path: 'company-registrations/:id',
    lazy: async () => {
      const { RegistrationDetailPage } = await import('./pages/RegistrationPages');
      return { Component: () => <RegistrationDetailPage admin /> };
    },
  },
];
export const companyOwnerRoutes: RouteObject[] = [
  {
    path: 'company',
    lazy: async () => ({ Component: (await import('./pages/CompanyPage')).CompanyPage }),
  },
  {
    path: 'company/:section',
    lazy: async () => ({ Component: (await import('./pages/CompanyPage')).CompanyPage }),
  },
];
