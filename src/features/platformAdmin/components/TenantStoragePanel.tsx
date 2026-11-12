import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ErrorBlock, LoadingBlock, StatusBadge } from '@/shared/ui';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import type { StatusTone } from '@/shared/ui/StatusBadge';
import { platformErrorMessage, platformApi } from '@/features/platform';

interface StorageService {
  service: string;
  status: string;
  failureCode: string | null;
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
  SHARED: { label: 'Dùng chung', tone: 'success' },
  DISABLED: { label: 'Không áp dụng', tone: 'neutral' },
  PROVISIONING: { label: 'Đang khởi tạo', tone: 'warning' },
  MISSING: { label: 'Chưa khởi tạo', tone: 'neutral' },
  FAILED: { label: 'Khởi tạo lỗi', tone: 'danger' },
  UNREACHABLE: { label: 'Không kết nối được', tone: 'danger' },
};

const DONE = new Set(['READY', 'SHARED', 'DISABLED']);

/**
 * Super Admin: the association's data storage in every service. Ready = its own schema exists; shared = the
 * service keeps it in the common schema; not applicable = that service's per-association storage is off.
 */
export function TenantStoragePanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantStorage<TenantStorage>(tenantId, signal),
    [tenantId],
  );
  const storage = useAsyncResource(loader);
  const [notice, setNotice] = useState<string | null>(null);
  const ensure = useSubmitAction((signal) =>
    platformApi.ensureTenantStorage<TenantStorage>(tenantId, signal),
  );

  async function retry() {
    setNotice(null);
    const outcome = await ensure.run();
    if (outcome.status === 'success') {
      if (!outcome.value.ready) setNotice('Vẫn còn dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.');
      storage.reload();
    } else if (outcome.status === 'error') {
      setNotice(platformErrorMessage(outcome.error));
    }
  }

  if (storage.error && !storage.data)
    return (
      <ErrorBlock
        error={storage.error}
        message={platformErrorMessage(storage.error)}
        onRetry={storage.reload}
      />
    );
  if (!storage.data) return <LoadingBlock rows={1} />;
  const pending = storage.data.services.filter((service) => !DONE.has(service.status));

  return (
    <ScrollPanel
      title="Lưu trữ dữ liệu"
      className="shrink-0"
      description={
        pending.length === 0
          ? 'Dữ liệu của hiệp hội đã sẵn sàng ở mọi dịch vụ.'
          : `${pending.length} dịch vụ chưa sẵn sàng; một số chức năng của hiệp hội có thể lỗi.`
      }
      actions={
        pending.length ? (
          <Button variant="outline" loading={ensure.pending} onClick={() => void retry()}>
            Thử khởi tạo lại
          </Button>
        ) : null
      }
    >
      <ul className="flex flex-col divide-y divide-border">
        {storage.data.services.map((service) => (
          <li
            key={service.service}
            className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 first:pt-0 last:pb-0"
          >
            <span className="min-w-0 text-sm text-fg">
              {SERVICE_NAMES[service.service] ?? service.service}
            </span>
            <StatusBadge
              {...(STATUS[service.status] ?? { label: service.status, tone: 'neutral' })}
            />
            {service.failureCode && !DONE.has(service.status) ? (
              <span className="w-full font-mono text-xs break-all text-fg-muted">
                {service.failureCode}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {notice ? <Alert tone="danger">{notice}</Alert> : null}
    </ScrollPanel>
  );
}
