import type { RouteObject } from 'react-router';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { PaymentReturnPage } from './pages/PaymentReturnPage';
import { PlanDetailPage } from './pages/PlanDetailPage';
import { PlatformPlansPage } from './pages/PlatformPlansPage';
import { ManagedAssociationPage } from './pages/ManagedAssociationPage';
import { RegistrationPaymentPage } from './pages/RegistrationPaymentPage';

/**
 * Assigned-association routes. The app router wraps them in the authentication guard only: a pending administrator has
 * an AA onboarding identity but no operational TENANT grant until initial payment/activation.
 */
export const associationOnboardingRoutes: RouteObject[] = [
  { path: '/platform-plans', element: <PlatformPlansPage /> },
  { path: '/platform-plans/:planId', element: <PlanDetailPage /> },
  { path: '/association-registration', element: <MyRegistrationsPage /> },
  { path: '/association-registration/payment-return', element: <PaymentReturnPage /> },
  { path: '/association-registration/:registrationId', element: <ManagedAssociationPage /> },
  {
    path: '/association-registration/:registrationId/payment',
    element: <RegistrationPaymentPage />,
  },
];
