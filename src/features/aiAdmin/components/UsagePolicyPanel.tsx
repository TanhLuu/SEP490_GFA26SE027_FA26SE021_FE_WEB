import { useRef, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import type { AppError } from '@/core/errors';
import { aiApi } from '../api/aiAdminApi';
import {
  aiError,
  type AiServerLimits,
  type AiUsageConfiguration,
  type AiUsagePolicy,
} from '../model/contracts';

// Same bounds as the AI service validates; generation budgets are server-owned (read-only below).
const fields = [
  ['questionMaxChars', 'Câu hỏi tối đa (ký tự)', 50, 8000],
  ['modelMaxConcurrency', 'Yêu cầu model chạy cùng lúc trên mỗi máy chủ', 1, 16],
  ['maxFailovers', 'Số lần chuyển mô hình khi lỗi', 0, 5],
] as const;
type ServerLimitLabel = readonly [keyof AiServerLimits, string];
const chatbotLimits: ReadonlyArray<ServerLimitLabel> = [
  ['chatOutputTokens', 'Trả lời tài liệu (token)'],
  ['summaryOutputTokens', 'Tóm tắt, so sánh (token)'],
  ['planningOutputTokens', 'Xác định yêu cầu (token)'],
  ['clarificationOutputTokens', 'Hỏi làm rõ (token)'],
  ['contextMaxChars', 'Ngữ cảnh tài liệu mỗi lượt (ký tự)'],
  ['historyMaxChars', 'Lịch sử hội thoại mỗi lượt (ký tự)'],
  ['documentReadMaxCalls', 'Lô đọc tối đa mỗi câu hỏi'],
  ['documentReadMaxChunks', 'Đoạn nguồn tối đa mỗi câu hỏi'],
  ['documentReadOutputTokens', 'Chọn trích đoạn mỗi lô (token)'],
  ['documentReadMaxCitations', 'Trích dẫn tối đa mỗi câu trả lời'],
  ['documentWorkflowTimeoutSeconds', 'Thời gian xử lý tối đa (giây)'],
];
const independentFeatureLimits: ReadonlyArray<ServerLimitLabel> = [
  ['matchingOutputTokens', 'Giải thích ghép đối tác (token)'],
  ['engagementOutputTokens', 'Phân tích hiệp hội (token)'],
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
          key={JSON.stringify(resource.data.configuration)}
          data={resource.data}
          reload={resource.reload}
        />
      ) : resource.status === 'loading' ? (
        <LoadingBlock />
      ) : null}
    </Panel>
  );
}

function PolicyForm({ data, reload }: { data: AiUsagePolicy; reload: () => void }) {
  const [draft, setDraft] = useState(data.configuration);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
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
    try {
      await aiApi.updateUsagePolicy({ configuration: draft });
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
        Chatbot chỉ trả lời từ tài liệu được cấp quyền. Gợi ý đối tác B2B và phân tích hiệp hội là
        các tính năng AI độc lập. Độ dài đầu ra và ngữ cảnh do máy chủ AI quản lý theo khả năng mô
        hình. Lượt sử dụng được cấu hình riêng trong gói dịch vụ.
      </Alert>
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
            Dùng lại câu trả lời cho câu hỏi độc lập trong cùng hiệp hội, với quyền đọc và phiên bản
            tài liệu còn hợp lệ. Ngữ cảnh hội thoại không dùng chung.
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
        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="px-1 font-medium text-fg">AI gợi ý đối tác B2B</legend>
          <p className="text-caption text-fg-muted">Áp dụng cho chức năng tính gợi ý đối tác.</p>
          <label className="block">
            Lần tính gợi ý mỗi doanh nghiệp/phút
            <input
              className={fieldClass}
              type="number"
              required
              min={1}
              max={600}
              step={1}
              value={draft.matchingRequestsPerCompanyMinute}
              onChange={(e) => change('matchingRequestsPerCompanyMinute', e.target.valueAsNumber)}
            />
          </label>
        </fieldset>
        <Button type="submit" loading={busy}>
          Lưu thay đổi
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
      <p className="mt-2 text-caption text-fg-muted">
        Ngữ cảnh tài liệu là trần trích đoạn trong một lô đọc, còn bị giới hạn bởi cửa sổ model. Một
        câu hỏi có thể đọc nhiều lô rồi tổng hợp; khi vượt giới hạn, câu trả lời báo chưa bao quát
        toàn bộ nguồn. Giới hạn số tài liệu, số trang và dung lượng tệp được hiển thị tại phần quản
        lý tài liệu hiệp hội.
      </p>
      <ServerLimitGroup title="Chatbot tài liệu" labels={chatbotLimits} limits={limits} />
      <ServerLimitGroup
        title="AI gợi ý đối tác và phân tích hiệp hội"
        labels={independentFeatureLimits}
        limits={limits}
      />
    </details>
  );
}

function ServerLimitGroup({
  title,
  labels,
  limits,
}: {
  title: string;
  labels: ReadonlyArray<ServerLimitLabel>;
  limits: AiServerLimits;
}) {
  return (
    <section aria-label={title} className="mt-4">
      <h3 className="font-medium text-fg">{title}</h3>
      <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {labels.map(([key, label]) => (
          <div key={key} className="flex justify-between gap-3">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="font-medium text-fg">
              {limits[key]?.toLocaleString('vi-VN') ?? 'Chưa được máy chủ cung cấp'}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
