/** Membership package contract, backend 23/10/2026. Labels come from allowance-fields. */
export const PACKAGE_ALLOWANCE_FIELDS = [
  'maxOpenBusinessNeeds',
  'connectionRequestsPerMonth',
  'meetingRequestsPerMonth',
  'aiQuestionsPerMonth',
] as const;
export type PackageAllowanceField = (typeof PACKAGE_ALLOWANCE_FIELDS)[number];
export interface AllowanceField {
  fieldName: PackageAllowanceField;
  name: string;
  description: string;
  unit: string;
  hint: string;
}
export const allowanceFieldsPath = '/company-membership/api/membership-allowance-fields';
export function hasPackageAllowanceFields(fields: readonly AllowanceField[]): boolean {
  return PACKAGE_ALLOWANCE_FIELDS.every((name) => fields.some((field) => field.fieldName === name));
}
