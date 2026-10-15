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
const description: Field = { key: 'description', label: 'Mô tả', max: 4000, kind: 'multiline' };
const name: Field = { key: 'name', label: 'Tên', required: true, max: 150 };
const code: Field = { key: 'code', label: 'Mã', required: true, max: 80 };
export const catalogs: Record<
  string,
  { title: string; id: string; fields: Field[]; versioned?: boolean; actions: string[] }
> = {
  'membership-packages': {
    title: 'Gói hội viên',
    id: 'packageId',
    fields: [
      code,
      name,
      description,
      { key: 'price', label: 'Giá mỗi kỳ', required: true, kind: 'number', minValue: 1 },
      {
        key: 'billingCycle',
        label: 'Chu kỳ',
        required: true,
        options: { MONTHLY: 'Theo tháng', YEARLY: 'Theo năm' },
      },
      { key: 'benefits', label: 'Quyền lợi trong gói', kind: 'multiline', max: 16000 },
    ],
    actions: ['activate', 'deactivate'],
  },
};
export const contactFields: Field[] = [
  { key: 'accountId', label: 'Mã tài khoản tham chiếu (tùy chọn)', kind: 'reference' },
  { key: 'fullName', label: 'Họ tên', required: true, max: 150 },
  { key: 'positionTitle', label: 'Chức danh', max: 150 },
  { key: 'email', label: 'Email', kind: 'email', max: 320 },
  { key: 'phone', label: 'Điện thoại', max: 30 },
  { key: 'isPrimary', label: 'Liên hệ chính', kind: 'toggle' },
];
export const offerFields: Field[] = [
  { key: 'title', label: 'Tiêu đề', required: true, max: 200 },
  { key: 'description', label: 'Nội dung', required: true, max: 16000, kind: 'multiline' },
  { key: 'validFrom', label: 'Bắt đầu (ISO 8601)', kind: 'instant' },
  { key: 'validTo', label: 'Kết thúc (ISO 8601)', kind: 'instant' },
];
export const reasonField: Field = {
  key: 'reason',
  label: 'Lý do',
  required: true,
  max: 2000,
  kind: 'multiline',
};
export function applicationComplete(view: Row): boolean {
  return (
    row(view.approvedBusinessRegistration ?? {}).status === 'APPROVED' &&
    row(view.company ?? {}).status === 'ACTIVE'
  );
}
export function canSubmitApplication(view: Row): boolean {
  return text(row(view.application), 'status') === 'DRAFT' && applicationComplete(view);
}
export function ownerChangeTypes(member: Row): Record<string, string> {
  return {
    ...(['ACTIVE', 'SUSPENDED', 'EXPIRED'].includes(text(member, 'status'))
      ? { LEAVE_ASSOCIATION: 'Rời hiệp hội' }
      : {}),
    ...(member.status === 'SUSPENDED' &&
    !!member.endsAt &&
    Date.parse(String(member.endsAt)) > Date.now()
      ? { REACTIVATE: 'Khôi phục' }
      : {}),
  };
}
