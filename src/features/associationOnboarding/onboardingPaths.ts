/** Applicant journey routes (any verified account; not an application area of a SYSTEM role). */
export const onboardingPaths = {
  plans: '/platform-plans',
  plan: (planId: string) => `/platform-plans/${encodeURIComponent(planId)}`,
  registrations: '/association-registration',
  newRegistration: '/association-registration/new',
  paymentReturn: '/association-registration/payment-return',
  registration: (registrationId: string) =>
    `/association-registration/${encodeURIComponent(registrationId)}`,
  editRegistration: (registrationId: string) =>
    `/association-registration/${encodeURIComponent(registrationId)}/edit`,
  payment: (registrationId: string) =>
    `/association-registration/${encodeURIComponent(registrationId)}/payment`,
} as const;
