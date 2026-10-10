import type { StatusTone } from '@/shared/ui';
import type {
  AssociationRegistrationStatus,
  BillingPeriod,
  CatalogStatus,
  InformationRequestStatus,
  SubscriptionOperation,
  SupportRequestStatus,
  TenantExportPackageStatus,
  TenantSettingValueType,
  TenantStatus,
  TenantSubscriptionStatus,
} from './contracts';

type StatusMeta = { label: string; tone: StatusTone };

/** Display metadata per backend enum value; unknown values render a neutral "unknown" badge. */
function lookup<T extends string>(table: Record<T, StatusMeta>, value: string): StatusMeta {
  return (
    (table as Record<string, StatusMeta | undefined>)[value] ?? {
      label: 'Không xác định',
      tone: 'neutral',
    }
  );
}

const REGISTRATION: Record<AssociationRegistrationStatus, StatusMeta> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  SUBMITTED: { label: 'Đã nộp', tone: 'info' },
  UNDER_REVIEW: { label: 'Đang xét duyệt', tone: 'info' },
  NEED_MORE_INFO: { label: 'Cần bổ sung', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'neutral' },
};

const INFORMATION_REQUEST: Record<InformationRequestStatus, StatusMeta> = {
  OPEN: { label: 'Chờ phản hồi', tone: 'warning' },
  RESPONDED: { label: 'Đã phản hồi', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

const TENANT: Record<TenantStatus, StatusMeta> = {
  PENDING: { label: 'Chờ thanh toán', tone: 'warning' },
  PROVISIONING: { label: 'Đang khởi tạo', tone: 'info' },
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  SUSPENDED: { label: 'Tạm đình chỉ', tone: 'danger' },
  CLOSING: { label: 'Đang đóng', tone: 'warning' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};

const SUBSCRIPTION: Record<TenantSubscriptionStatus, StatusMeta> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', tone: 'warning' },
  ACTIVE: { label: 'Đang hiệu lực', tone: 'success' },
  PAST_DUE: { label: 'Quá hạn', tone: 'danger' },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
};

const SUPPORT: Record<SupportRequestStatus, StatusMeta> = {
  OPEN: { label: 'Mới', tone: 'info' },
  IN_PROGRESS: { label: 'Đang xử lý', tone: 'warning' },
  RESOLVED: { label: 'Đã giải quyết', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

const EXPORT: Record<TenantExportPackageStatus, StatusMeta> = {
  REQUESTED: { label: 'Đã yêu cầu', tone: 'info' },
  GENERATING: { label: 'Đang tạo', tone: 'info' },
  READY: { label: 'Sẵn sàng', tone: 'success' },
  DOWNLOADED: { label: 'Đã tải', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
};

const CATALOG: Record<CatalogStatus, StatusMeta> = {
  ACTIVE: { label: 'Đang dùng', tone: 'success' },
  INACTIVE: { label: 'Ngừng dùng', tone: 'neutral' },
};

export const registrationStatus = (value: string) => lookup(REGISTRATION, value);
export const informationRequestStatus = (value: string) => lookup(INFORMATION_REQUEST, value);
export const tenantStatus = (value: string) => lookup(TENANT, value);
export const subscriptionStatus = (value: string) => lookup(SUBSCRIPTION, value);
export const supportStatus = (value: string) => lookup(SUPPORT, value);
export const exportStatus = (value: string) => lookup(EXPORT, value);
export const catalogStatus = (value: string) => lookup(CATALOG, value);

export const REGISTRATION_STATUSES = Object.keys(REGISTRATION) as AssociationRegistrationStatus[];
export const TENANT_STATUSES = Object.keys(TENANT) as TenantStatus[];

const BILLING_PERIOD: Record<BillingPeriod, string> = {
  MONTHLY: 'Theo tháng',
  QUARTERLY: 'Theo quý',
  YEARLY: 'Theo năm',
};
export const BILLING_PERIODS = Object.keys(BILLING_PERIOD) as BillingPeriod[];
export function billingPeriodLabel(value: string): string {
  return (BILLING_PERIOD as Record<string, string | undefined>)[value] ?? value;
}

const OPERATION: Record<SubscriptionOperation, string> = {
  INITIAL: 'Đăng ký ban đầu',
  RENEW: 'Gia hạn',
  CHANGE_PLAN: 'Đổi gói',
};
export function subscriptionOperationLabel(value: string): string {
  return (OPERATION as Record<string, string | undefined>)[value] ?? value;
}

const VALUE_TYPE: Record<TenantSettingValueType, string> = {
  STRING: 'Văn bản',
  BOOLEAN: 'Bật/tắt',
  NUMBER: 'Số',
  JSON: 'JSON',
};
export const SETTING_VALUE_TYPES = Object.keys(VALUE_TYPE) as TenantSettingValueType[];
export function settingValueTypeLabel(value: string): string {
  return (VALUE_TYPE as Record<string, string | undefined>)[value] ?? value;
}

/** `source` of an effective feature/quota: plan baseline or a SUPER_ADMIN override. */
export function entitlementSourceLabel(source: string): string {
  if (source === 'BASIC') return 'Quyền cơ bản';
  if (source === 'PLAN') return 'Theo gói';
  if (source === 'OVERRIDE') return 'Điều chỉnh riêng';
  return source;
}
