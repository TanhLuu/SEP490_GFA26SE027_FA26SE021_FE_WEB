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
  SUSPENDED: { label: 'Đang tạm đình chỉ', tone: 'danger' },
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
  OPEN: { label: 'Chờ xử lý', tone: 'info' },
  IN_PROGRESS: { label: 'Đang xử lý', tone: 'warning' },
  RESOLVED: { label: 'Đã giải quyết', tone: 'success' },
};

/** Pass `activatedAt` when it is known: an association closed before it ever operated had its setup cancelled. */
export const tenantStatus = (value: string, activatedAt?: string | null): StatusMeta =>
  value === 'CLOSED' && activatedAt === null
    ? { label: 'Đã hủy khởi tạo', tone: 'neutral' }
    : lookup(TENANT, value);
export function subscriptionStatus(
  value: string,
  paymentVerified = false,
  operation?: SubscriptionOperation,
): StatusMeta {
  if (value === 'PENDING_PAYMENT' && paymentVerified) {
    return {
      label:
        operation === 'INITIAL' ? 'Đã thanh toán – chờ kích hoạt' : 'Đã thanh toán – chờ hiệu lực',
      tone: 'info',
    };
  }
  return lookup(SUBSCRIPTION, value);
}
export const supportStatus = (value: string) => lookup(SUPPORT, value);

export const TENANT_STATUSES = Object.keys(TENANT) as TenantStatus[];

const BILLING_PERIOD: Record<BillingPeriod, string> = {
  MONTHLY: 'Theo tháng',
  YEARLY: 'Theo năm',
};
export function billingPeriodLabel(value: string): string {
  return (BILLING_PERIOD as Record<string, string | undefined>)[value] ?? value;
}

/** After a price: `7.000 đ / năm`. */
export function billingPeriodUnit(value: string): string {
  return billingPeriodLabel(value).replace('Theo ', '');
}

/** Entitlements come from the subscription plan or basic platform access. */
export function entitlementSourceLabel(source: string): string {
  if (source === 'BASIC') return 'Quyền cơ bản';
  if (source === 'PLAN') return 'Theo gói';
  return source;
}
