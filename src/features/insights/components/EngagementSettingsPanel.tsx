import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, CheckboxField, LoadingBlock } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import type { EngagementSettings } from '../model/contracts';
import { percent } from '../model/engagementFlags';
import { insightsErrorMessage } from '../model/insightsModel';

/**
 * The association's own choices: share anonymised outcomes to improve the shared model, and how sensitive the
 * "needs attention" flag is. Only the association administrator can change them (the Backend refuses staff).
 */
export function EngagementSettingsPanel({
  tenantId,
  sharedThreshold,
  onSaved,
}: {
  tenantId: string;
  /** The shared model's threshold, shown when the association follows it. */
  sharedThreshold: number | null;
  onSaved: () => void;
}) {
  const settings = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => insightsApi.engagementSettings(tenantId, signal),
      [tenantId],
    ),
  );
  if (!settings.data)
    return settings.status === 'error' ? (
      <Alert tone="danger">{insightsErrorMessage(settings.error)}</Alert>
    ) : (
      <LoadingBlock rows={1} />
    );
  return (
    <SettingsForm
      key={settings.data.version}
      tenantId={tenantId}
      data={settings.data}
      sharedThreshold={sharedThreshold}
      onSaved={() => {
        settings.reload();
        onSaved();
      }}
    />
  );
}

function SettingsForm({
  tenantId,
  data,
  sharedThreshold,
  onSaved,
}: {
  tenantId: string;
  data: EngagementSettings;
  sharedThreshold: number | null;
  onSaved: () => void;
}) {
  const [share, setShare] = useState(data.shareForTraining);
  const [own, setOwn] = useState(data.threshold !== null);
  const [threshold, setThreshold] = useState(data.threshold ?? sharedThreshold ?? 0.5);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction(
    (signal, body: Parameters<typeof insightsApi.updateEngagementSettings>[1]) =>
      insightsApi.updateEngagementSettings(tenantId, body, signal),
  );

  async function submit() {
    setMessage(null);
    const outcome = await save.run({
      shareForTraining: share,
      threshold: own ? Math.round(threshold * 100) / 100 : null,
      version: data.version,
    });
    if (outcome.status === 'success') {
      setMessage({ tone: 'success', text: 'Đã lưu. Áp dụng từ lần đánh giá tiếp theo.' });
      onSaved();
    } else if (outcome.status === 'error')
      setMessage({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
  }

  return (
    <details className="rounded-lg border border-border bg-surface p-4 text-body">
      <summary className="cursor-pointer font-medium text-fg">
        Cài đặt phân loại của hiệp hội ·{' '}
        {data.threshold === null ? 'ngưỡng chung' : `ngưỡng riêng ${percent(data.threshold)}`} ·{' '}
        {data.shareForTraining ? 'đang chia sẻ dữ liệu' : 'không chia sẻ dữ liệu'}
      </summary>
      <div className="mt-4 flex flex-col gap-4">
        <CheckboxField
          label="Cho phép dùng dữ liệu của hiệp hội để cải thiện mô hình chung"
          checked={share}
          onChange={setShare}
          description="Chỉ gồm số lượt hoạt động, số ngày còn tới hạn và kết quả gia hạn; tên và mã doanh nghiệp được mã hóa một chiều. Quản trị nền tảng không thấy hội viên của hiệp hội."
        />
        <CheckboxField
          label="Dùng ngưỡng gắn cờ riêng cho hiệp hội"
          checked={own}
          onChange={setOwn}
          description={`Không chọn thì dùng ngưỡng của mô hình chung${sharedThreshold === null ? '' : ` (${percent(sharedThreshold)})`}.`}
        />
        {own ? (
          <div className="space-y-2">
            <label className="block font-medium text-fg" htmlFor="engagement-own-threshold">
              Gắn cờ “Cần quan tâm” khi khả năng không gia hạn từ {percent(threshold)}
            </label>
            <input
              id="engagement-own-threshold"
              type="range"
              min={0.2}
              max={0.8}
              step={0.02}
              value={threshold}
              className="w-full accent-primary"
              onChange={(event) => setThreshold(Number(event.target.value))}
            />
            <p className="text-caption text-fg-secondary">
              Ngưỡng thấp hơn: gắn cờ nhiều hội viên hơn, ít bỏ sót nhưng báo nhầm nhiều hơn.
            </p>
          </div>
        ) : null}
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
        <div>
          <Button loading={save.pending} onClick={() => void submit()}>
            Lưu cài đặt
          </Button>
        </div>
      </div>
    </details>
  );
}
