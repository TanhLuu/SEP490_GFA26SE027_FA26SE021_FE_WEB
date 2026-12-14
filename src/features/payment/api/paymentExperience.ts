/** The IAM scope query every billing read carries. */
export const billingScope = (type: 'COMPANY' | 'TENANT', id: string) => ({
  iamScopeType: type,
  iamScopeId: id,
});
