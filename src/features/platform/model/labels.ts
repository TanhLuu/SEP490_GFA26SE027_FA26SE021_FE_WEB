import type { StatusTone } from '@/shared/ui';
import type {
  BillingPeriod,
  SubscriptionOperation,
  SupportRequestStatus,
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

const TENANT: Record<TenantStatus, StatusMeta> = {
  PENDING: { label: 'Chờ kích hoạt', tone: 'warning' },
  PROVISIONING: { label: 'Đang khởi tạo', tone: 'info' },
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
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

export const tenantStatus = (value: string) => lookup(TENANT, value);
export const subscriptionStatus = (value: string) => lookup(SUBSCRIPTION, value);
export const supportStatus = (value: string) => lookup(SUPPORT, value);

export const TENANT_STATUSES = Object.keys(TENANT) as TenantStatus[];

const BILLING_PERIOD: Record<BillingPeriod, string> = {
  MONTHLY: 'Theo tháng',
  YEARLY: 'Theo năm',
};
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

/** `source` of an effective feature/quota: plan baseline or a SUPER_ADMIN override. */
export function entitlementSourceLabel(source: string): string {
  if (source === 'BASIC') return 'Quyền cơ bản';
  if (source === 'PLAN') return 'Theo gói';
  if (source === 'OVERRIDE') return 'Điều chỉnh riêng';
  return source;
}
