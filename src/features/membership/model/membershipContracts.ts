import type { Field } from '@/shared/ui/RecordForm';
import { row, text, type Row } from '@/shared/types/records';
export const MEMBERSHIP_API = '/company-membership/api';
export function associationPath(tenantId: string) {
  return `${MEMBERSHIP_API}/association/tenants/${tenantId}`;
}
/** Platform directory of ACTIVE associations open to membership discovery (public display data only). */
export const ASSOCIATION_DIRECTORY_API = '/platform-tenant/api/associations';
/** Association-admin lookup of invitable (ACTIVE) companies; requires a search term. */
export function companyLookupPath(tenantId: string) {
  return `${associationPath(tenantId)}/company-lookup`;
}
export function ownerPath(companyId: string) {
  return `${MEMBERSHIP_API}/companies/${companyId}`;
}
/** Fields of a membership package as the association edits and reads them. */
export const packageFields: Field[] = [
  { key: 'code', label: 'Mã', required: true, max: 80 },
  { key: 'name', label: 'Tên', required: true, max: 150 },
  { key: 'description', label: 'Mô tả', max: 4000, kind: 'multiline' },
  { key: 'price', label: 'Giá mỗi kỳ', required: true, kind: 'number', minValue: 1 },
  {
    key: 'billingCycle',
    label: 'Chu kỳ',
    required: true,
    options: { MONTHLY: 'Theo tháng', YEARLY: 'Theo năm' },
  },
];
function applicationComplete(view: Row): boolean {
  return (
    row(view.approvedBusinessRegistration ?? {}).status === 'APPROVED' &&
    row(view.company ?? {}).status === 'ACTIVE'
  );
}
export function canSubmitApplication(view: Row): boolean {
  return text(row(view.application), 'status') === 'DRAFT' && applicationComplete(view);
}
