import { useEffect } from 'react';
import { apiRequest, platformTenantPath } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformErrorMessage } from '../model/platformErrors';

interface HealthService {
  service: string;
  reporting: boolean;
  uptimeSeconds: number | null;
  p95Milliseconds: number | null;
  errorRate: number | null;
  lastReportAt: string | null;
}
interface Health {
  checkedAt: string;
  services: HealthService[];
}
const load = (signal: AbortSignal) =>
  apiRequest<Health>(platformTenantPath('/api/admin/platform/system-health'), {
    authenticated: true,
    signal,
  });
const names: Record<string, string> = {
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
const duration = (value: number | null) =>
  value === null ? '—' : `${Math.floor(value / 3600)} giờ ${Math.floor((value % 3600) / 60)} phút`;

export function SystemHealthPage() {
  const health = useAsyncResource(load);
  const reload = health.reload;
  useEffect(() => {
    const timer = window.setInterval(reload, 15000);
    return () => window.clearInterval(timer);
  }, [reload]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Sức khỏe hệ thống"
        description="Số liệu OpenTelemetry từ các dịch vụ, tổng hợp qua Prometheus. Tự cập nhật sau mỗi 15 giây."
      />
      <Panel
        title="Dịch vụ đang vận hành"
        description="P95 và tỷ lệ lỗi HTTP 5xx trong 5 phút gần nhất; chưa có lượt đo sẽ hiện dấu gạch."
      >
        {health.error ? (
          <ErrorBlock
            error={health.error}
            message={platformErrorMessage(health.error)}
            onRetry={reload}
          />
        ) : !health.data ? (
          <LoadingBlock rows={4} />
        ) : (
          <>
            <DataTable<HealthService>
              caption="Sức khỏe theo dịch vụ"
              rows={health.data.services}
              rowKey={(row) => row.service}
              columns={[
                { header: 'Dịch vụ', cell: (row) => names[row.service] ?? row.service },
                {
                  header: 'Trạng thái',
                  cell: (row) => (
                    <StatusBadge
                      tone={row.reporting ? 'success' : 'warning'}
                      label={row.reporting ? 'Đang gửi số liệu' : 'Chưa nhận số liệu mới'}
                    />
                  ),
                },
                { header: 'Thời gian chạy', cell: (row) => duration(row.uptimeSeconds) },
                {
                  header: 'Độ trễ P95',
                  cell: (row) =>
                    row.p95Milliseconds === null
                      ? '—'
                      : `${row.p95Milliseconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} ms`,
                },
                {
                  header: 'Tỷ lệ lỗi 5xx',
                  cell: (row) =>
                    row.errorRate === null
                      ? '—'
                      : `${(row.errorRate * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`,
                },
                {
                  header: 'Nhận lần cuối',
                  cell: (row) => (row.lastReportAt ? formatDateTime(row.lastReportAt) : '—'),
                },
              ]}
            />
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-caption text-fg-muted">
                Kiểm tra lúc {formatDateTime(health.data.checkedAt)}
              </p>
              <Button variant="outline" disabled={health.status === 'loading'} onClick={reload}>
                Cập nhật
              </Button>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
