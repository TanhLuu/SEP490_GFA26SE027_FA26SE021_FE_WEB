/** Billing Gateway prefix and the IAM scope query every billing read carries. */
export const BILLING_API = '/billing-payment/api/billing';
export const billingScope = (type: 'COMPANY' | 'TENANT', id: string) => ({
  iamScopeType: type,
  iamScopeId: id,
});
