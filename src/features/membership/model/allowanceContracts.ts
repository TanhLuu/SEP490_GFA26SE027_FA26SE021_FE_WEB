export const allowanceApi = '/company-membership/api';
export interface PackageAllowances {
  aiQuestionsPerMonth: number | null;
  connectionRequestsPerMonth: number | null;
  meetingRequestsPerMonth: number | null;
  maxOpenBusinessNeeds: number | null;
}
export interface AllowanceField {
  fieldName: keyof PackageAllowances;
  name: string;
  description: string;
  unit: string;
  hint: string;
}
export interface AllowanceUsage {
  fieldName: keyof PackageAllowances;
  name: string;
  unit: string;
  limit: number | null;
  used: number;
  remaining: number | null;
  periodEnd: string | null;
}
export interface MembershipAllowancesView {
  allowances: AllowanceUsage[];
  maxQuestionChars?: number;
}
