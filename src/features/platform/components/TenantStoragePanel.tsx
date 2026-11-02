import { useCallback, useState } from 'react';
import { apiRequest, platformTenantPath } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ErrorBlock, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import type { StatusTone } from '@/shared/ui/StatusBadge';
import { platformErrorMessage } from '../model/platformErrors';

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
  PROVISIONING: { label: 'Đang khởi tạo', tone: 'warning' },
  MISSING: { label: 'Chưa khởi tạo', tone: 'neutral' },
  FAILED: { label: 'Khởi tạo lỗi', tone: 'danger' },
  UNREACHABLE: { label: 'Không kết nối được', tone: 'danger' },
};

const DONE = new Set(['READY', 'SHARED', 'DISABLED']);

const path = (tenantId: string, suffix = '') =>
  platformTenantPath(`/api/admin/tenants/${encodeURIComponent(tenantId)}/storage${suffix}`);

/** Super Admin: whether every service keeps this association's data ready; details only when one is not. */
export function TenantStoragePanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<TenantStorage>(path(tenantId), { authenticated: true, signal }),
    [tenantId],
  );
  const storage = useAsyncResource(loader);
  const [notice, setNotice] = useState<string | null>(null);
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
    <Panel title="Lưu trữ dữ liệu" className="sa-tenant-storage">
      {pending.length === 0 ? (
        <p className="text-body text-fg-secondary">Dữ liệu của hiệp hội đã sẵn sàng.</p>
      ) : (
        <div className="space-y-3">
          <ul className="space-y-2">
            {pending.map((service) => (
              <li key={service.service} className="flex flex-wrap items-center gap-3 text-body">
                <span className="font-medium text-fg">
                  {SERVICE_NAMES[service.service] ?? service.service}
                </span>
                <StatusBadge
                  {...(STATUS[service.status] ?? { label: service.status, tone: 'neutral' })}
                />
              </li>
            ))}
          </ul>
          <Button variant="outline" loading={ensure.pending} onClick={() => void retry()}>
            Thử khởi tạo lại
          </Button>
          {notice ? <Alert tone="danger">{notice}</Alert> : null}
        </div>
      )}
    </Panel>
  );
}
