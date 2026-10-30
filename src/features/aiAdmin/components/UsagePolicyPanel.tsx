import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useRef, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { AppError } from '@/core/errors';
import {
  aiApi,
  aiError,
  type AiServerLimits,
  type AiUsageConfiguration,
  type AiUsagePolicy,
} from '../model/contracts';

// Same bounds as the AI service validates; generation budgets are server-owned (read-only below).
const fields = [
  ['questionMaxChars', 'Câu hỏi tối đa (ký tự)', 50, 8000],
  ['matchingRequestsPerCompanyMinute', 'Lần tính gợi ý mỗi doanh nghiệp/phút', 1, 600],
  ['modelMaxConcurrency', 'Yêu cầu chạy cùng lúc trên mỗi nhà cung cấp', 1, 16],
  ['maxFailovers', 'Số lần chuyển mô hình khi lỗi', 0, 5],
] as const;
const serverLimitLabels: ReadonlyArray<readonly [keyof AiServerLimits, string]> = [
  ['chatOutputTokens', 'Trả lời chat (token)'],
  ['summaryOutputTokens', 'Tóm tắt, so sánh (token)'],
  ['matchingOutputTokens', 'Giải thích ghép đối tác (token)'],
  ['engagementOutputTokens', 'Phân tích hiệp hội (token)'],
  ['planningOutputTokens', 'Xác định yêu cầu (token)'],
  ['clarificationOutputTokens', 'Hỏi làm rõ (token)'],
  ['dialogueOutputTokens', 'Xã giao (token)'],
  ['contextMaxChars', 'Ngữ cảnh tài liệu (ký tự)'],
  ['historyMaxChars', 'Lịch sử hội thoại (ký tự)'],
];
const fieldClass =
  'mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-fg';

export function UsagePolicyPanel() {
  const resource = useAsyncResource(aiApi.usagePolicy);
  return (
    <Panel
      title="Chính sách sử dụng AI"
      description="Chỉ quản trị nền tảng được thay đổi. Áp dụng từ yêu cầu tiếp theo."
    >
      <ResourceStatus {...resource} errorMessage={aiError} />
      {resource.data ? (
        <PolicyForm
          key={resource.data.current.version}
          data={resource.data}
          reload={resource.reload}
        />
      ) : resource.status === 'loading' ? (
        <LoadingBlock />
      ) : (
        <ReloadButton variant="outline" onClick={resource.reload}>
          Tải lại chính sách
        </ReloadButton>
      )}
    </Panel>
  );
}

function PolicyForm({ data, reload }: { data: AiUsagePolicy; reload: () => void }) {
  const [draft, setDraft] = useState(data.current.configuration);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const attempt = useRef<{ payload: string; requestId: string } | null>(null);
  const running = useRef(false);
  function change<K extends keyof AiUsageConfiguration>(key: K, value: AiUsageConfiguration[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
    setDone(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setDone(false);
    const body = { expectedVersion: data.current.version, configuration: draft };
    const payload = JSON.stringify(body);
    if (attempt.current?.payload !== payload)
      attempt.current = { payload, requestId: crypto.randomUUID() };
    try {
      await aiApi.updateUsagePolicy({ ...body, requestId: attempt.current.requestId });
      attempt.current = null;
      setDone(true);
      reload();
    } catch (failure) {
      setError(aiError(failure as AppError));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <Alert tone="info">
        Độ dài đầu ra và ngữ cảnh do máy chủ AI quản lý theo khả năng mô hình. Lượt sử dụng được cấu
        hình riêng trong gói dịch vụ.
      </Alert>
      <p className="text-caption text-fg-muted">
        {data.current.version > 0 && data.current.createdAt
          ? `Phiên bản ${data.current.version} · ${formatDateTime(data.current.createdAt)}`
          : 'Đang dùng cấu hình mặc định. Lưu chính sách để tạo phiên bản đầu tiên.'}
      </p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {done ? <Alert tone="success">Đã lưu chính sách.</Alert> : null}
      <fieldset disabled={busy} className="space-y-5">
        <label className="block">
          Cách trả lời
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
        <div className="grid grid-cols-2 gap-4">
          {fields.map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                className={fieldClass}
                type="number"
                required
                step={1}
                min={min}
                max={max}
                value={draft[key]}
                onChange={(e) => change(key, e.target.valueAsNumber)}
              />
            </label>
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-subtle p-4">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={draft.cacheEnabled}
              onChange={(e) => change('cacheEnabled', e.target.checked)}
            />
            Dùng lại câu trả lời chung có căn cứ
          </label>
          <p className="text-caption text-fg-muted">
            Chỉ chia sẻ trong cùng hiệp hội và cùng quyền xem tài liệu. Thông tin tài khoản và câu
            hỏi nối tiếp không dùng chung.
          </p>
          <label className="block">
            Thời gian lưu câu trả lời (giây)
            <input
              className={fieldClass}
              type="number"
              required
              min={60}
              max={2592000}
              step={1}
              value={draft.cacheSeconds}
              onChange={(e) => change('cacheSeconds', e.target.valueAsNumber)}
            />
          </label>
        </div>
        <Button type="submit" loading={busy}>
          Lưu chính sách
        </Button>
      </fieldset>
      {data.serverLimits ? <ServerLimits limits={data.serverLimits} /> : null}
    </form>
  );
}

function ServerLimits({ limits }: { limits: AiServerLimits }) {
  return (
    <details className="rounded-xl border border-border bg-subtle p-4">
      <summary className="cursor-pointer font-medium text-fg">
        Giới hạn kỹ thuật của máy chủ (chỉ xem)
      </summary>
      <p className="mt-2 text-caption text-fg-muted">
        Thay đổi bằng cấu hình triển khai của dịch vụ AI để tránh đặt nhầm làm trợ lý ngừng hoạt
        động.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2">
        {serverLimitLabels.map(([key, label]) => (
          <div key={key} className="flex justify-between gap-3">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="font-medium text-fg">{limits[key].toLocaleString('vi-VN')}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
