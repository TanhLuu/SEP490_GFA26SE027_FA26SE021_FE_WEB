import { apiRequest, platformTenantPath } from '@/core/api';
import type { StatusTone } from '@/shared/ui/StatusBadge';

export interface HealthService {
  service: string;
  reporting: boolean;
  uptimeSeconds: number | null;
  p95Milliseconds: number | null;
  errorRate: number | null;
  lastReportAt: string | null;
}
/** Thresholds come with the snapshot (server configuration) and mark a service as over its limit. */
export interface Health {
  checkedAt: string;
  p95ThresholdMilliseconds: number;
  errorRateThreshold: number;
  services: HealthService[];
}
type HealthThresholds = Pick<Health, 'p95ThresholdMilliseconds' | 'errorRateThreshold'>;

export const HEALTH_REFRESH_MS = 15000;

export const loadHealth = (signal: AbortSignal) =>
  apiRequest<Health>(platformTenantPath('/api/admin/platform/system-health'), {
    authenticated: true,
    signal,
  });

const SERVICE_NAMES: Record<string, string> = {
  gateway: 'Cổng API',
  'iam-service': 'Tài khoản',
  'platform-tenant-service': 'Nền tảng và hiệp hội',
  'company-membership-service': 'Doanh nghiệp và hội viên',
  'community-event-service': 'Cộng đồng và sự kiện',
  'b2b-networking-service': 'Giao thương',
  'billing-payment-service': 'Thanh toán',
  'notification-service': 'Thông báo',
  'insights-audit-service': 'Báo cáo và nhật ký',
  'ai-service': 'Trợ lý AI',
};

export const serviceName = (service: string) => SERVICE_NAMES[service] ?? service;
export const milliseconds = (value: number) =>
  `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} ms`;
export const percent = (value: number) =>
  `${(value * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
export const uptime = (value: number | null) =>
  value === null ? '—' : `${Math.floor(value / 3600)} giờ ${Math.floor((value % 3600) / 60)} phút`;

export interface ServiceState {
  tone: StatusTone;
  label: string;
}

export function serviceState(row: HealthService, thresholds: HealthThresholds): ServiceState {
  if (!row.reporting) return { tone: 'warning', label: 'Chưa nhận số liệu' };
  if (
    (row.p95Milliseconds ?? 0) > thresholds.p95ThresholdMilliseconds ||
    (row.errorRate ?? 0) > thresholds.errorRateThreshold
  )
    return { tone: 'danger', label: 'Vượt ngưỡng' };
  return { tone: 'success', label: 'Bình thường' };
}

export interface HealthSummary {
  tone: StatusTone;
  headline: string;
  reporting: number;
  total: number;
  slowest: HealthService | null;
  mostErrors: HealthService | null;
}

export function summarizeHealth(health: Health): HealthSummary {
  const services = health.services;
  const states = services.map((row) => serviceState(row, health).tone);
  const over = states.filter((tone) => tone === 'danger').length;
  const silent = states.filter((tone) => tone === 'warning').length;
  const measured = (pick: (row: HealthService) => number | null) =>
    services.reduce<HealthService | null>((top, row) => {
      const value = pick(row);
      return value !== null && (top === null || value > (pick(top) ?? -1)) ? row : top;
    }, null);
  const headline = !services.length
    ? 'Chưa có dịch vụ nào được cấu hình giám sát'
    : over
      ? `${over} dịch vụ vượt ngưỡng P95 hoặc tỷ lệ lỗi`
      : silent
        ? `${silent} dịch vụ chưa gửi số liệu mới`
        : 'Tất cả dịch vụ hoạt động bình thường';
  return {
    tone: !services.length ? 'neutral' : over ? 'danger' : silent ? 'warning' : 'success',
    headline,
    reporting: services.length - silent,
    total: services.length,
    slowest: measured((row) => row.p95Milliseconds),
    mostErrors: measured((row) => row.errorRate),
  };
}
