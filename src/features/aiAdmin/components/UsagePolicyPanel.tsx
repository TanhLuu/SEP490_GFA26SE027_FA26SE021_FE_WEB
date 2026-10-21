import { useRef, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { AppError } from '@/core/errors';
import { aiApi, aiError, type AiUsageConfiguration, type AiUsagePolicy } from '../model/contracts';

const limits = [
  ['chatOutputTokens', 'Trả lời thông thường', 128, 4096],
  ['summaryOutputTokens', 'Tóm tắt, so sánh và câu hỏi nhiều ý', 128, 4096],
  ['matchingOutputTokens', 'Giải thích ghép đối tác', 128, 2048],
  ['engagementOutputTokens', 'Giải thích mức độ hoạt động', 128, 4096],
] as const;
const fieldClass =
  'mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-fg';

export function UsagePolicyPanel() {
  const resource = useAsyncResource(aiApi.usagePolicy);
  return (
    <Panel
      title="Chính sách sử dụng AI"
      description="Áp dụng toàn hệ thống từ câu hỏi tiếp theo. Chỉ quản trị nền tảng được thay đổi."
    >
      <ResourceStatus {...resource} errorMessage={aiError} />
      {!resource.data ? (
        resource.status === 'loading' ? (
          <LoadingBlock />
        ) : (
          <Button variant="outline" onClick={resource.reload}>
            Thử tải lại chính sách
          </Button>
        )
      ) : (
        <PolicyForm
          key={resource.data.current.version}
          data={resource.data}
          reload={resource.reload}
        />
      )}
    </Panel>
  );
}

function PolicyForm({ data, reload }: { data: AiUsagePolicy; reload: () => void }) {
  const [draft, setDraft] = useState(data.current.configuration);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [restoreVersion, setRestoreVersion] = useState('');
  const attempt = useRef<{ payload: string; requestId: string } | null>(null);
  const running = useRef(false);
  function change<K extends keyof AiUsageConfiguration>(key: K, value: AiUsageConfiguration[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
    setDone('');
  }
  async function save(restore: number | null = null) {
    if (running.current) return;
    if (!restore && draft.summaryOutputTokens < draft.chatOutputTokens) {
      setError('Giới hạn tóm tắt phải bằng hoặc lớn hơn trả lời thông thường.');
      return;
    }
    running.current = true;
    setBusy(true);
    setError('');
    setDone('');
    const body = {
      expectedVersion: data.current.version,
      configuration: restore ? null : draft,
      restoreVersion: restore,
    };
    const payload = JSON.stringify(body);
    if (attempt.current?.payload !== payload)
      attempt.current = { payload, requestId: crypto.randomUUID() };
    const requestId = attempt.current.requestId;
    try {
      await aiApi.updateUsagePolicy({ ...body, requestId });
      setDone(restore ? 'Đã khôi phục bằng một phiên bản mới.' : 'Đã lưu chính sách.');
      attempt.current = null;
      reload();
    } catch (failure) {
      setError(aiError(failure as AppError));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void save();
  }
  return (
    <div className="space-y-5">
      <Alert tone="info">
        Token đầu ra chịu giới hạn thấp nhất giữa chính sách này, gói dịch vụ, mô hình và ngân sách
        còn lại. Tăng giá trị ở đây không làm tăng hạn mức của hiệp hội.
      </Alert>
      <p className="text-caption text-fg-muted">
        {data.current.version
          ? `Phiên bản ${data.current.version} · ${formatDateTime(data.current.createdAt)}`
          : 'Đang dùng mặc định từ cấu hình triển khai.'}
      </p>
      {error ? (
        <Alert tone="danger">
          {error}{' '}
          <Button variant="outline" disabled={busy} onClick={reload}>
            Tải lại
          </Button>
        </Alert>
      ) : null}
      {done ? <Alert tone="success">{done}</Alert> : null}
      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy} className="space-y-5">
          <label className="block text-body font-medium">
            Cách trả lời mặc định
            <select
              className={fieldClass}
              value={draft.answerStyle}
              onChange={(e) =>
                change('answerStyle', e.target.value as AiUsageConfiguration['answerStyle'])
              }
            >
              <option value="CONCISE">Ngắn gọn</option>
              <option value="STANDARD">Đủ ý</option>
              <option value="DETAILED">Chi tiết</option>
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {limits.map(([key, label, min, max]) => (
              <label key={key} className="block text-body font-medium">
                {label}
                <span className="block text-caption font-normal text-fg-muted">
                  Token đầu ra tối đa · {min}–{max}
                </span>
                <input
                  className={fieldClass}
                  type="number"
                  required
                  min={min}
                  max={max}
                  step={1}
                  value={draft[key]}
                  onChange={(e) => change(key, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-subtle p-4 space-y-3">
            <label className="flex min-h-11 items-center gap-3 text-body font-medium">
              <input
                type="checkbox"
                checked={draft.cacheEnabled}
                onChange={(e) => change('cacheEnabled', e.target.checked)}
              />
              Dùng lại câu trả lời chung có căn cứ
            </label>
            <p className="text-caption text-fg-muted">
              Các hội viên được dùng lại câu trả lời trong cùng hiệp hội và cùng quyền xem tài liệu.
              Khi tài liệu thay đổi, hệ thống tra cứu lại. Không chia sẻ thông tin riêng hoặc câu
              hỏi nối tiếp.
            </p>
            <label className="block text-body">
              Thời gian giữ câu trả lời lấy trực tiếp từ tài liệu
              <select
                className={fieldClass}
                disabled={!draft.cacheEnabled}
                value={draft.cacheSeconds}
                onChange={(e) => change('cacheSeconds', Number(e.target.value))}
              >
                {![86400, 604800, 2592000].includes(draft.cacheSeconds) ? (
                  <option value={draft.cacheSeconds}>
                    Hiện tại:{' '}
                    {draft.cacheSeconds < 3600
                      ? `${draft.cacheSeconds / 60} phút`
                      : `${draft.cacheSeconds / 3600} giờ`}
                  </option>
                ) : null}
                <option value={86400}>1 ngày</option>
                <option value={604800}>7 ngày (khuyên dùng)</option>
                <option value={2592000}>30 ngày</option>
              </select>
            </label>
            <p className="text-caption text-fg-muted">
              Câu do mô hình tổng hợp chỉ giữ tối đa 10 phút. Những cách hỏi khác chỉ dùng chung khi
              hệ thống xác định cùng câu hỏi; câu gần giống nhưng khác điều kiện sẽ được tra cứu
              lại. Lời chào và cảm ơn không tìm tài liệu. Ngữ cảnh riêng chỉ dùng trong cuộc trò
              chuyện đang mở.
            </p>
          </div>
          <details className="rounded-xl border border-border p-4">
            <summary className="cursor-pointer font-semibold">Giới hạn nâng cao</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label>
                Ngữ cảnh tài liệu tối đa (ký tự)
                <input
                  className={fieldClass}
                  type="number"
                  required
                  min={1024}
                  max={12000}
                  step={1}
                  value={draft.contextMaxChars}
                  onChange={(e) => change('contextMaxChars', Number(e.target.value))}
                />
              </label>
              <label>
                Lịch sử hội thoại tối đa (ký tự)
                <input
                  className={fieldClass}
                  type="number"
                  required
                  min={0}
                  max={8000}
                  step={1}
                  value={draft.historyMaxChars}
                  onChange={(e) => change('historyMaxChars', Number(e.target.value))}
                />
              </label>
              <label>
                Số lần chuyển model khi lỗi
                <select
                  className={fieldClass}
                  value={draft.maxFailovers}
                  onChange={(e) => change('maxFailovers', Number(e.target.value))}
                >
                  {[0, 1, 2].map((v) => (
                    <option value={v} key={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-3 text-caption text-fg-muted">
              Không gọi lại khi hết hạn mức, sai quyền, sai dữ liệu hoặc câu trả lời bị cắt. Chỉ
              chuyển sang model thuộc gói.
            </p>
          </details>
          <Button type="submit">{busy ? 'Đang lưu…' : 'Lưu chính sách'}</Button>
        </fieldset>
      </form>
      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer font-semibold">Lịch sử và khôi phục</summary>
        {(data.history?.length ?? 0) === 0 ? (
          <p className="mt-3 text-fg-muted">Chưa có thay đổi từ quản trị viên.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <label className="block">
              Phiên bản muốn khôi phục
              <select
                className={fieldClass}
                disabled={busy}
                value={restoreVersion}
                onChange={(e) => setRestoreVersion(e.target.value)}
              >
                <option value="">Chọn phiên bản</option>
                {data.history
                  ?.filter((r) => r.version !== data.current.version)
                  .map((r) => (
                    <option value={r.version} key={r.version}>
                      Phiên bản {r.version} · {formatDateTime(r.createdAt)}
                    </option>
                  ))}
              </select>
            </label>
            <Button
              variant="outline"
              disabled={busy || !restoreVersion}
              onClick={() => void save(Number(restoreVersion))}
            >
              Khôi phục phiên bản đã chọn
            </Button>
            <ul className="space-y-2 text-caption text-fg-muted">
              {data.history?.map((r) => (
                <li key={r.version}>
                  Phiên bản {r.version} · {formatDateTime(r.createdAt)} · Người sửa:{' '}
                  {r.actorAccountId}
                  {r.restoredFrom ? ` · Khôi phục từ bản ${r.restoredFrom}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </details>
    </div>
  );
}
