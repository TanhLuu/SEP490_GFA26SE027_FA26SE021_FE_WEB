import type { RouteObject } from 'react-router';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { PaymentReturnPage } from './pages/PaymentReturnPage';
import { PlanDetailPage } from './pages/PlanDetailPage';
import { PlatformPlansPage } from './pages/PlatformPlansPage';
import { RegistrationDetailPage } from './pages/RegistrationDetailPage';
import { RegistrationFormPage } from './pages/RegistrationFormPage';
import { RegistrationPaymentPage } from './pages/RegistrationPaymentPage';

/**
 * Applicant routes. The app router wraps them in the authentication guard only: an applicant has
 * no SYSTEM role yet, and the initial payment must work before ASSOCIATION_ADMIN exists.
 */
export const associationOnboardingRoutes: RouteObject[] = [
  { path: '/platform-plans', element: <PlatformPlansPage /> },
  { path: '/platform-plans/:planId', element: <PlanDetailPage /> },
  { path: '/association-registration', element: <MyRegistrationsPage /> },
  { path: '/association-registration/new', element: <RegistrationFormPage /> },
  { path: '/association-registration/payment-return', element: <PaymentReturnPage /> },
  { path: '/association-registration/:registrationId', element: <RegistrationDetailPage /> },
  { path: '/association-registration/:registrationId/edit', element: <RegistrationFormPage /> },
  {
    path: '/association-registration/:registrationId/payment',
    element: <RegistrationPaymentPage />,
  },
];
