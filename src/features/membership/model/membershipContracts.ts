import type { Field } from '@/shared/ui/RecordForm';
import { rows, text, type Row } from '@/shared/types/records';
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
  'membership-tiers': {
    title: 'Hạng hội viên',
    id: 'tierId',
    fields: [code, name, description],
    actions: ['activate', 'deactivate'],
  },
  'membership-requirements': {
    title: 'Yêu cầu hội viên',
    id: 'membershipRequirementId',
    versioned: true,
    fields: [
      code,
      { ...name, max: 200 },
      description,
      {
        key: 'requirementType',
        label: 'Loại yêu cầu',
        required: true,
        options: { INFORMATION: 'Thông tin', DOCUMENT: 'Tài liệu' },
      },
      { key: 'isRequired', label: 'Bắt buộc', kind: 'toggle' },
      { key: 'sortOrder', label: 'Thứ tự', kind: 'number', required: true },
    ],
    actions: ['activate', 'deactivate'],
  },
  'membership-tags': {
    title: 'Nhãn hội viên',
    id: 'membershipTagId',
    versioned: true,
    fields: [{ ...name, max: 100 }, description],
    actions: ['activate', 'deactivate'],
  },
  'unit-types': {
    title: 'Loại đơn vị',
    id: 'unitTypeId',
    fields: [code, name, description],
    actions: ['activate', 'deactivate'],
  },
  units: {
    title: 'Đơn vị hiệp hội',
    id: 'organizationUnitId',
    fields: [
      { key: 'unitTypeId', label: 'Mã loại đơn vị', required: true, kind: 'reference' },
      { key: 'parentUnitId', label: 'Mã đơn vị cha', kind: 'reference' },
      { ...name, max: 200 },
      description,
    ],
    actions: ['activate', 'deactivate', 'archive'],
  },
};
export const benefitFields: Field[] = [
  { key: 'benefitName', label: 'Quyền lợi', required: true, max: 200 },
  description,
  { key: 'sortOrder', label: 'Thứ tự', required: true, kind: 'number' },
];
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
  return rows(view.requirements)
    .filter((r) => r.isRequiredSnapshot === true)
    .every((r) =>
      r.requirementTypeSnapshot === 'INFORMATION'
        ? !!text(r, 'responseText').trim()
        : rows(view.documents).some(
            (d) => d.applicationRequirementId === r.applicationRequirementId,
          ),
    );
}
export function canSubmitApplication(view: Row): boolean {
  const application = view.application as Row;
  return (
    ['DRAFT', 'NEED_MORE_INFO'].includes(text(application, 'status')) &&
    applicationComplete(view) &&
    (application.status !== 'NEED_MORE_INFO' ||
      rows(view.informationRequests).every((r) => r.status !== 'OPEN'))
  );
}
export function ownerChangeTypes(member: Row): Record<string, string> {
  return {
    ...(member.status === 'ACTIVE' && !member.billingInvoiceId
      ? { UPGRADE_TIER: 'Nâng hạng', DOWNGRADE_TIER: 'Hạ hạng' }
      : {}),
    ...(['ACTIVE', 'SUSPENDED', 'EXPIRED'].includes(text(member, 'status'))
      ? { LEAVE_ASSOCIATION: 'Rời hiệp hội' }
      : {}),
    ...(['SUSPENDED', 'EXPIRED'].includes(text(member, 'status'))
      ? { REACTIVATE: 'Khôi phục' }
      : {}),
  };
}
