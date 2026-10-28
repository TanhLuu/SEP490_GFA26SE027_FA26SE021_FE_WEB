import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useRef, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { AppError } from '@/core/errors';
import { aiApi, aiError, type AiUsageConfiguration, type AiUsagePolicy } from '../model/contracts';

const fields = [
  ['questionMaxChars', 'Câu hỏi tối đa (ký tự)'],
  ['contextMaxChars', 'Ngữ cảnh tài liệu tối đa (ký tự)'],
  ['historyMaxChars', 'Lịch sử hội thoại tối đa (ký tự)'],
  ['chatOutputTokens', 'Đầu ra trả lời chat (token)'],
  ['summaryOutputTokens', 'Đầu ra tóm tắt, so sánh (token)'],
  ['matchingOutputTokens', 'Đầu ra giải thích ghép đối tác (token)'],
  ['engagementOutputTokens', 'Đầu ra phân tích hiệp hội (token)'],
  ['dialogueOutputTokens', 'Đầu ra xã giao (token)'],
  ['planningOutputTokens', 'Đầu ra xác định yêu cầu (token)'],
  ['clarificationOutputTokens', 'Đầu ra hỏi làm rõ (token)'],
  ['matchingRequestsPerCompanyMinute', 'Lần tính gợi ý mỗi doanh nghiệp/phút'],
  ['modelMaxConcurrency', 'Yêu cầu chạy cùng lúc vào mô hình'],
  ['maxFailovers', 'Số lần chuyển mô hình khi lỗi'],
] as const;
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
        Giới hạn đầu ra tuân theo chính sách và khả năng mô hình. Lượt sử dụng được cấu hình riêng
        trong gói dịch vụ.
      </Alert>
      <p className="text-caption text-fg-muted">
        Phiên bản {data.current.version} · {formatDateTime(data.current.createdAt)}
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
          {fields.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                className={fieldClass}
                type="number"
                required
                step={1}
                min={0}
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
              min={1}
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
    </form>
  );
}
