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
