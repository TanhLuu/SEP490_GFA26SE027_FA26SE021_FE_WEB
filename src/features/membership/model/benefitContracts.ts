export const benefitApi = '/company-membership/api';
export interface BenefitDefinition {
  code: string;
  name: string;
  description?: string | null;
  unit: string;
  measureKind: string;
  resetPeriod: string;
  defaultWhenUnset: string;
  enforcedBy: string;
  status: string;
  displayOrder: number;
  version: number;
}
/** SA catalog row with what changing it would affect. */
export interface AdminBenefitDefinition extends BenefitDefinition {
  /** Active packages whose current version excludes or caps this benefit. */
  restrictingPackages: number;
  restrictingAssociations: number;
  recordedUses: number;
}
export interface BenefitLimit {
  benefitCode: string;
  included: boolean;
  limitValue: number | null;
}
export interface BenefitUsage {
  code: string;
  name: string;
  unit: string;
  included: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
  periodEnd: string | null;
}
export interface MembershipBenefitsView {
  benefits: BenefitUsage[];
}
