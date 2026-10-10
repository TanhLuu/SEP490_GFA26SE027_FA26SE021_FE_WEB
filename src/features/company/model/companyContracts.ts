import type { Field } from '@/shared/ui/RecordForm';
export const COMPANY_API = '/company-membership/api';
export const visibility = {
  PUBLIC: 'Công khai',
  ASSOCIATION_MEMBERS: 'Hội viên hiệp hội',
  CONNECTED_ONLY: 'Đã kết nối',
  PRIVATE: 'Riêng tư',
};
export const profileFields: Field[] = [
  { key: 'displayName', label: 'Tên hiển thị', required: true, max: 255 },
  { key: 'foundedDate', label: 'Ngày thành lập', kind: 'date' },
  { key: 'websiteUrl', label: 'Website', kind: 'url', max: 500 },
  { key: 'description', label: 'Giới thiệu', kind: 'multiline', max: 4000 },
  { key: 'logoObjectKey', label: 'Tham chiếu logo đã lưu', max: 500 },
  { key: 'companySize', label: 'Quy mô', max: 100 },
];
export const registrationFields: Field[] = [
  { key: 'taxId', label: 'Mã số thuế', required: true, max: 50 },
  { key: 'legalName', label: 'Tên pháp lý', required: true, max: 255 },
  ...profileFields,
];
export const documentFields: Field[] = [
  { key: 'documentType', label: 'Loại tài liệu', required: true, max: 80 },
  { key: 'fileName', label: 'Tên tệp', required: true, max: 255 },
  { key: 'objectKey', label: 'Tham chiếu đối tượng đã lưu', required: true, max: 500 },
  { key: 'checksumSha256', label: 'SHA-256', required: true, kind: 'checksum' },
];
const name: Field = { key: 'name', label: 'Tên', required: true, max: 200 };
const description: Field = { key: 'description', label: 'Mô tả', kind: 'multiline', max: 4000 };
const visible: Field = { key: 'visibilityLevel', label: 'Hiển thị', options: visibility };
const primary: Field = { key: 'isPrimary', label: 'Thông tin chính', kind: 'toggle' };
export const companySections: Record<
  string,
  { title: string; key: string; id: string; fields: Field[]; archive?: boolean }
> = {
  contacts: {
    title: 'Liên hệ',
    key: 'contacts',
    id: 'companyContactId',
    fields: [
      {
        key: 'contactType',
        label: 'Loại',
        required: true,
        options: {
          EMAIL: 'Email',
          PHONE: 'Điện thoại',
          ADDRESS: 'Địa chỉ',
          WEBSITE: 'Website',
          OTHER: 'Khác',
        },
      },
      { key: 'label', label: 'Nhãn', max: 100 },
      { key: 'value', label: 'Thông tin', required: true, max: 500 },
      primary,
      visible,
    ],
  },
  representatives: {
    title: 'Người đại diện',
    key: 'representatives',
    id: 'representativeId',
    fields: [
      { key: 'accountId', label: 'Mã tài khoản tham chiếu', required: true, kind: 'reference' },
      { key: 'fullNameSnapshot', label: 'Họ tên', required: true, max: 150 },
      { key: 'positionTitle', label: 'Chức danh', max: 150 },
      primary,
      {
        key: 'status',
        label: 'Trạng thái',
        required: true,
        options: { ACTIVE: 'Hoạt động', INACTIVE: 'Không hoạt động' },
      },
    ],
  },
  'products-services': {
    title: 'Sản phẩm / dịch vụ',
    key: 'productsServices',
    id: 'productServiceId',
    archive: true,
    fields: [name, description, { key: 'categoryText', label: 'Phân loại', max: 200 }, visible],
  },
  capabilities: {
    title: 'Năng lực',
    key: 'capabilities',
    id: 'capabilityId',
    archive: true,
    fields: [name, { ...description, required: true }, visible],
  },
  markets: {
    title: 'Thị trường',
    key: 'markets',
    id: 'companyMarketId',
    fields: [
      {
        key: 'marketType',
        label: 'Loại thị trường',
        required: true,
        options: {
          DOMESTIC_REGION: 'Vùng trong nước',
          COUNTRY: 'Quốc gia',
          EXPORT_MARKET: 'Thị trường xuất khẩu',
        },
      },
      { key: 'marketCode', label: 'Mã thị trường', required: true, max: 50 },
      { key: 'marketName', label: 'Tên thị trường', required: true, max: 150 },
      primary,
    ],
  },
  industries: { title: 'Ngành nghề', key: 'industries', id: 'industryId', fields: [primary] },
  'visibility-policies': {
    title: 'Chính sách hiển thị',
    key: 'visibilityPolicies',
    id: 'resourceType',
    fields: [{ ...visible, required: true }],
  },
};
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
