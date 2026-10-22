import { useCallback, useState } from 'react';
import { apiRequest, platformTenantPath } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import type { StatusTone } from '@/shared/ui/StatusBadge';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformErrorMessage } from '../model/platformErrors';

interface StorageService {
  service: string;
  status: string;
  schemaVersion: string | null;
  latestVersion: string | null;
  failureCode: string | null;
  updatedAt: string | null;
}

interface TenantStorage {
  tenantId: string;
  ready: boolean;
  services: StorageService[];
}

const SERVICE_NAMES: Record<string, string> = {
  Community: 'Sự kiện và cộng đồng',
  Company: 'Doanh nghiệp và hội viên',
  Ai: 'Trợ lý AI và gợi ý kết nối',
  Notification: 'Thông báo',
};

const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  READY: { label: 'Sẵn sàng', tone: 'success' },
  SHARED: { label: 'Dùng chung (RLS)', tone: 'info' },
  PROVISIONING: { label: 'Đang khởi tạo', tone: 'warning' },
  MISSING: { label: 'Chưa khởi tạo', tone: 'neutral' },
  FAILED: { label: 'Khởi tạo lỗi', tone: 'danger' },
  DISABLED: { label: 'Không áp dụng', tone: 'neutral' },
  UNREACHABLE: { label: 'Không kết nối được', tone: 'danger' },
};

const path = (tenantId: string, suffix = '') =>
  platformTenantPath(`/api/admin/tenants/${encodeURIComponent(tenantId)}/storage${suffix}`);

/** Whether the schema has every migration this build knows (numbers for .NET services, a revision for AI). */
function versionLabel(row: StorageService): string {
  if (!row.schemaVersion) return '—';
  if (!row.latestVersion || row.schemaVersion === row.latestVersion) return row.schemaVersion;
  return `${row.schemaVersion} (mới nhất ${row.latestVersion})`;
}

/** Super Admin: where each service keeps this association's data (its own schema) and whether it is ready. */
export function TenantStoragePanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<TenantStorage>(path(tenantId), { authenticated: true, signal }),
    [tenantId],
  );
  const storage = useAsyncResource(loader);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const ensure = useSubmitAction((signal) =>
    apiRequest<TenantStorage>(path(tenantId, '/ensure'), {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );

  async function retry() {
    setNotice(null);
    const outcome = await ensure.run();
    if (outcome.status === 'success') {
      setNotice(
        outcome.value.ready
          ? { tone: 'success', text: 'Lưu trữ của hiệp hội đã sẵn sàng ở mọi dịch vụ.' }
          : {
              tone: 'danger',
              text: 'Vẫn còn dịch vụ chưa sẵn sàng. Xem trạng thái bên dưới rồi thử lại sau.',
            },
      );
      storage.reload();
    } else if (outcome.status === 'error') {
      setNotice({ tone: 'danger', text: platformErrorMessage(outcome.error) });
    }
  }

  if (storage.status === 'loading' && !storage.data) return <LoadingBlock rows={2} />;
  if (!storage.data)
    return storage.error ? (
      <ErrorBlock
        error={storage.error}
        message={platformErrorMessage(storage.error)}
        onRetry={storage.reload}
      />
    ) : (
      <LoadingBlock rows={2} />
    );
  const data = storage.data;
  const needsRetry = data.services.some((s) =>
    ['FAILED', 'MISSING', 'PROVISIONING', 'UNREACHABLE'].includes(s.status),
  );

  return (
    <Panel
      title="Lưu trữ dữ liệu của hiệp hội"
      description="Mỗi dịch vụ giữ dữ liệu của hiệp hội trong schema riêng. Hiệp hội chỉ được kích hoạt khi mọi dịch vụ đã sẵn sàng."
      flush
    >
      <DataTable<StorageService>
        caption="Trạng thái lưu trữ theo dịch vụ"
        rows={data.services}
        rowKey={(row) => row.service}
        columns={[
          {
            header: 'Dịch vụ',
            cell: (row) => (
              <span className="font-medium text-fg">
                {SERVICE_NAMES[row.service] ?? row.service}
              </span>
            ),
          },
          {
            header: 'Trạng thái',
            cell: (row) => (
              <div className="flex flex-col gap-1">
                <StatusBadge {...(STATUS[row.status] ?? { label: row.status, tone: 'neutral' })} />
                {row.failureCode ? (
                  <span className="text-xs text-fg-secondary">{row.failureCode}</span>
                ) : null}
              </div>
            ),
          },
          { header: 'Phiên bản schema', hideOnMobile: true, cell: (row) => versionLabel(row) },
          {
            header: 'Cập nhật',
            hideOnMobile: true,
            cell: (row) => (row.updatedAt ? formatDateTime(row.updatedAt) : '—'),
          },
        ]}
      />
      <div className="flex flex-col gap-3 border-t border-border px-4 py-3">
        {data.services.length === 0 ? (
          <p className="text-sm text-fg-secondary">
            Hệ thống đang dùng lưu trữ chung cho mọi hiệp hội.
          </p>
        ) : null}
        {needsRetry ? (
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" loading={ensure.pending} onClick={() => void retry()}>
              Thử khởi tạo lại
            </Button>
          </div>
        ) : null}
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </div>
    </Panel>
  );
}
