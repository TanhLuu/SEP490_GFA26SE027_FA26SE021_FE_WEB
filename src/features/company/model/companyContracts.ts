import type { Field } from '@/shared/ui/RecordForm';
export const COMPANY_API = '/company-membership/api';
export const profileFields: Field[] = [
  { key: 'displayName', label: 'Tên hiển thị', required: true, max: 255 },
  { key: 'email', label: 'Email doanh nghiệp', kind: 'email', max: 320 },
  { key: 'phone', label: 'Số điện thoại doanh nghiệp', max: 50 },
  { key: 'address', label: 'Địa chỉ doanh nghiệp', max: 500 },
  { key: 'foundedDate', label: 'Ngày thành lập', kind: 'date' },
  { key: 'description', label: 'Giới thiệu', kind: 'multiline', max: 4000 },
  { key: 'logoObjectKey', label: 'Tham chiếu logo đã lưu', max: 500 },
];
export const registrationFields: Field[] = [
  { key: 'taxId', label: 'Mã số thuế', required: true, max: 50 },
  { key: 'legalName', label: 'Tên pháp lý', required: true, max: 255 },
  ...profileFields,
];
export function registrationActions(status: string, admin: boolean): string[] {
  return admin
    ? status === 'SUBMITTED'
      ? ['start-review']
      : status === 'UNDER_REVIEW'
        ? ['request-more-info', 'approve', 'reject']
        : []
    : status === 'DRAFT'
      ? ['submit']
      : ['NEED_MORE_INFO', 'REJECTED'].includes(status)
        ? ['resubmit']
        : [];
}
export const actionLabels: Record<string, string> = {
  'start-review': 'Bắt đầu xét duyệt',
  'request-more-info': 'Yêu cầu bổ sung',
  approve: 'Duyệt',
  reject: 'Từ chối',
  submit: 'Gửi xét duyệt',
  resubmit: 'Gửi lại',
  activate: 'Kích hoạt',
  deactivate: 'Ngừng hoạt động',
  cancel: 'Hủy',
  suspend: 'Tạm ngưng',
  expire: 'Xác nhận hết hạn',
};
