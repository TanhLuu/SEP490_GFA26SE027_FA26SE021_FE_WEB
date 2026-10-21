import { useCallback, useRef, useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, ConfirmDialog, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { aiApi, aiError } from '../model/contracts';

export function CacheManagementPanel({ tenantId }: { tenantId?: string }) {
  const load = useCallback(
    (signal: AbortSignal) => aiApi.cacheStatus(signal, tenantId),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const running = useRef(false);
  const scope = tenantId ? 'hiệp hội này' : 'tất cả hiệp hội';

  async function reset() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await aiApi.resetCache(tenantId, crypto.randomUUID());
      setOpen(false);
      setDone(`Đã làm mới dữ liệu dùng lại của ${scope}.`);
      resource.reload();
    } catch (failure) {
      setError(aiError(normalizeError(failure)));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Dữ liệu AI dùng lại"
      description={`Theo dõi cache của ${scope}. Chính sách thời gian lưu được quản lý tại Chính sách sử dụng AI.`}
    >
      <ResourceStatus {...resource} errorMessage={aiError} />
      {resource.data ? (
        <div className="space-y-4">
          <p className="text-body text-fg-secondary">
            {!resource.data.enabled
              ? 'Redis chưa được bật trong cấu hình triển khai.'
              : resource.data.available
                ? 'Redis đang hoạt động.'
                : 'Redis tạm thời không khả dụng; hệ thống dùng nguồn dữ liệu chính.'}
          </p>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {[
              ['Lượt dùng lại', resource.data.hits],
              ['Lượt chưa có cache', resource.data.misses],
              ['Lượt lưu cache', resource.data.writes],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-subtle p-3">
                <dt className="text-caption text-fg-muted">{label}</dt>
                <dd className="mt-1 text-body font-semibold">
                  {Number(value).toLocaleString('vi-VN')}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-caption text-fg-muted">
            Số liệu vận hành tạm thời, có thể mất khi Redis được khôi phục. Lịch sử sử dụng token
            được theo dõi riêng.
          </p>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy || resource.status === 'loading'}
          onClick={resource.reload}
        >
          Tải lại trạng thái
        </Button>
        <Button
          variant="outline"
          disabled={busy || !resource.data || (resource.data.enabled && !resource.data.available)}
          onClick={() => {
            setOpen(true);
            setError('');
            setDone('');
          }}
        >
          Làm mới cache {scope}
        </Button>
      </div>
      {done ? (
        <div className="mt-3">
          <Alert tone="success">{done}</Alert>
        </div>
      ) : null}
      <ConfirmDialog
        open={open}
        title={`Làm mới cache ${scope}?`}
        confirmLabel="Làm mới cache"
        description="Các câu hỏi tiếp theo sẽ đọc dữ liệu mới và có thể mất thêm thời gian xử lý."
        busy={busy}
        onConfirm={() => void reset()}
        onCancel={() => setOpen(false)}
      >
        <p className="text-body text-fg-secondary">
          Giữ nguyên tài liệu, lịch sử chat và số token đã sử dụng.
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </ConfirmDialog>
    </Panel>
  );
}
