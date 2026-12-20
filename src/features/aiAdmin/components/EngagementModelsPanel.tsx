import { useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  DetailList,
  EmptyBlock,
  FormDialog,
  LoadingBlock,
  Panel,
  TextField,
} from '@/shared/ui';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { ResourceStatus } from '@/shared/ui/ManagementControls';

import { engagementApi } from '../api/aiAdminApi';
import {
  engagementError,
  modelSourceLabel,
  percent,
  pointAt,
  testMetrics,
  type EngagementModel,
  type EngagementSchedule,
} from '../model/engagementModels';
import { TrainPanel, HistoryPanel } from './EngagementTraining';
import { when } from '../model/engagementLabels';
import { EngagementMetricStrip } from './EngagementMetricStrip';

type EngagementView = 'current' | 'train' | 'history';

/**
 * Super Admin page body: the serving model, training and model history as tabs, each sized to fit
 * one screen. The schedule is a one-line summary beside the tabs; it is edited in a dialog.
 */
export function EngagementModelsPanel() {
  const models = useAsyncResource(engagementApi.models);
  const active = models.data?.find((model) => model.isActive) ?? null;
  const [view, setView] = useState<EngagementView>('current');
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DetailTabs
          label="Phân loại hội viên"
          idPrefix="engagement"
          active={view}
          onSelect={setView}
          tabs={[
            { id: 'current', label: 'Mô hình đang dùng' },
            { id: 'train', label: 'Huấn luyện mới' },
            { id: 'history', label: 'Lịch sử huấn luyện', count: models.data?.length },
          ]}
        />
        <ScheduleSummary />
      </div>
      {/* ResourceStatus always renders a wrapper; only mount it with an error so the gap stays even. */}
      {models.error ? <ResourceStatus {...models} errorMessage={engagementError} /> : null}
      <div id="engagement-tab-panel" role="tabpanel" aria-labelledby={`engagement-${view}-tab`}>
        {view === 'current' ? (
          models.data ? (
            active ? (
              <ActiveModelPanel
                key={`${active.id}:${active.threshold}`}
                model={active}
                onChanged={models.reload}
              />
            ) : (
              <Panel title="Mô hình đang dùng">
                <EmptyBlock
                  title="Chưa chọn mô hình"
                  description="Mở “Lịch sử huấn luyện”, chọn một bản và bấm “Kích hoạt” để dùng cho lần phân loại tiếp theo."
                />
              </Panel>
            )
          ) : models.status === 'loading' ? (
            <LoadingBlock />
          ) : null
        ) : view === 'train' ? (
          <TrainPanel onTrained={models.reload} />
        ) : models.data ? (
          <HistoryPanel models={models.data} onChanged={models.reload} />
        ) : models.status === 'loading' ? (
          <LoadingBlock />
        ) : null}
      </div>
    </div>
  );
}

function scheduleText(data: EngagementSchedule) {
  if (!data.enabled) return 'Đang tắt';
  const hour = `${String(data.runAtHour).padStart(2, '0')}:00`;
  const every =
    data.intervalHours === 24
      ? `hằng ngày lúc ${hour}`
      : data.intervalHours % 24 === 0
        ? `mỗi ${data.intervalHours / 24} ngày lúc ${hour}`
        : `mỗi ${data.intervalHours} giờ`;
  return `Đang bật · ${every} · lần tới ${when(data.nextRunAt)}`;
}

function ScheduleSummary() {
  const schedule = useAsyncResource(engagementApi.schedule);
  const [open, setOpen] = useState(false);
  const data = schedule.data;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <p className="min-w-0 truncate text-caption text-fg-secondary">
        <span className="font-semibold text-fg">Tự phân loại:</span>{' '}
        {data
          ? scheduleText(data)
          : schedule.error
            ? engagementError(schedule.error)
            : 'Đang tải lịch…'}
      </p>
      <Button
        variant="outline"
        className="min-h-9! shrink-0 px-3! py-1!"
        disabled={!data && !schedule.error}
        onClick={() => (data ? setOpen(true) : schedule.reload())}
      >
        {data ? 'Chỉnh lịch' : 'Tải lại'}
      </Button>
      {data && open ? (
        <FormDialog
          open
          title="Lịch tự phân loại"
          description="Áp dụng cho hiệp hội có gói “Phân tích nâng cao”; hiệp hội vẫn có thể “Đánh giá lại” thủ công."
          size="sm"
          onClose={() => setOpen(false)}
        >
          <ScheduleForm
            key={data.version}
            data={data}
            onSaved={() => {
              schedule.reload();
              setOpen(false);
            }}
          />
        </FormDialog>
      ) : null}
    </div>
  );
}

function ScheduleForm({ data, onSaved }: { data: EngagementSchedule; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(data.enabled);
  const [interval, setInterval] = useState(String(data.intervalHours));
  const [hour, setHour] = useState(String(data.runAtHour));
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction((signal, body: Parameters<typeof engagementApi.updateSchedule>[0]) =>
    engagementApi.updateSchedule(body, signal),
  );
  const daily = Number(interval) % 24 === 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const intervalHours = Number(interval);
    const runAtHour = Number(hour);
    if (
      !Number.isInteger(intervalHours) ||
      intervalHours < 1 ||
      intervalHours > 168 ||
      !Number.isInteger(runAtHour) ||
      runAtHour < 0 ||
      runAtHour > 23
    ) {
      setMessage({
        tone: 'danger',
        text: 'Khoảng cách chạy từ 1 đến 168 giờ, giờ chạy từ 0 đến 23.',
      });
      return;
    }
    const outcome = await save.run({ enabled, intervalHours, runAtHour, version: data.version });
    if (outcome.status === 'success') {
      setMessage({ tone: 'success', text: 'Đã lưu lịch chạy.' });
      onSaved();
    } else if (outcome.status === 'error')
      setMessage({ tone: 'danger', text: engagementError(outcome.error) });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <DetailList
        items={[
          { label: 'Lần chạy gần nhất', value: when(data.lastRunAt) },
          {
            label: 'Lần chạy tiếp theo',
            value: data.enabled ? when(data.nextRunAt) : 'Đang tắt',
          },
        ]}
      />
      <CheckboxField label="Tự động phân loại theo lịch" checked={enabled} onChange={setEnabled} />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Chạy mỗi (giờ)"
          type="number"
          min={1}
          max={168}
          value={interval}
          hint="24 = mỗi ngày, 168 = mỗi tuần"
          onChange={(event) => setInterval(event.target.value)}
        />
        <TextField
          label="Giờ chạy (VN)"
          type="number"
          min={0}
          max={23}
          value={hour}
          disabled={!daily}
          hint={daily ? '0–23 giờ' : 'Chỉ khi chạy theo ngày'}
          onChange={(event) => setHour(event.target.value)}
        />
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div className="flex justify-end">
        <Button type="submit" loading={save.pending}>
          Lưu lịch chạy
        </Button>
      </div>
    </form>
  );
}

function ActiveModelPanel({ model, onChanged }: { model: EngagementModel; onChanged: () => void }) {
  const [threshold, setThreshold] = useState(model.threshold);
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal, value: number | null) =>
    engagementApi.threshold(model.id, value, signal),
  );
  const point = pointAt(model.thresholdCurve, threshold);
  const metrics = testMetrics(model);
  const checks = model.metrics.quality?.validation;

  async function apply(value: number | null) {
    setError(null);
    const outcome = await save.run(value);
    if (outcome.status === 'success') onChanged();
    else if (outcome.status === 'error') setError(engagementError(outcome.error));
  }

  return (
    <Panel
      title="Hồi quy logistic (LR)"
      description={
        <span className="text-caption">
          {modelSourceLabel(model)} · huấn luyện {when(model.trainedAt)} ·{' '}
          <span className="break-all text-fg-muted">{model.modelVersion}</span>
        </span>
      }
    >
      {model.synthetic ? (
        <Alert tone="warning">
          Mô hình học trên dữ liệu mô phỏng: chỉ để minh họa cách phân loại. Khi có lịch sử gia hạn
          thật, hãy huấn luyện lại từ các hiệp hội đồng ý chia sẻ.
        </Alert>
      ) : null}
      {/* Test-set quality on the left, the threshold the SA tunes on the right. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="engagement-metrics" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="engagement-metrics" className="text-body font-semibold text-fg">
              Chất lượng trên nhóm kiểm tra
            </h3>
            <span className="text-caption text-fg-muted">
              tại ngưỡng huấn luyện {percent(model.trainedThreshold)}
            </span>
          </div>
          <EngagementMetricStrip
            label="Chất lượng trên nhóm kiểm tra"
            items={[
              { label: 'AUC', value: metrics.auc?.toFixed(2) ?? '—' },
              { label: 'F1', value: metrics.f1?.toFixed(2) ?? '—' },
              { label: 'Cảnh báo đúng', value: percent(metrics.precision), hint: 'Precision' },
              { label: 'Phát hiện', value: percent(metrics.recall), hint: 'Recall' },
            ]}
          />
          <p className="text-caption text-fg-muted">
            Đối chứng (theo tỷ lệ gia hạn chung): AUC{' '}
            {model.metrics.baseline?.test?.auc?.toFixed(2) ?? '—'}, AP{' '}
            {model.metrics.baseline?.test?.average_precision?.toFixed(2) ?? '—'} · AP mô hình{' '}
            {metrics.average_precision?.toFixed(2) ?? '—'} · Mẫu học / kiểm định / kiểm tra:{' '}
            {model.metrics.data?.train?.rows ?? '—'} / {model.metrics.data?.validation?.rows ?? '—'}{' '}
            / {model.metrics.data?.test?.rows ?? '—'}.
          </p>
          {checks?.precision_at_10pct != null && (
            <p className="text-sm text-fg-secondary">
              Ước tính từ tập kiểm định ở ngưỡng huấn luyện. Nếu 10% hội viên không gia hạn, khoảng{' '}
              {percent(checks.precision_at_10pct)} cảnh báo sẽ đúng. Đây là tình huống giả định.
            </p>
          )}
          {checks?.b2b_recall != null && (
            <p className="text-sm text-fg-secondary">
              Khi chỉ có dữ liệu B2B, mô hình phát hiện {percent(checks.b2b_recall)} số hội viên
              không gia hạn trên tập kiểm định ở ngưỡng huấn luyện.
            </p>
          )}
        </section>
        <section className="min-w-0 space-y-3 lg:border-l lg:border-border lg:pl-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label className="text-body font-semibold text-fg" htmlFor="engagement-threshold">
              Ngưỡng gắn cờ “Cần quan tâm”
            </label>
            <span className="text-caption text-fg-secondary">
              xác suất không gia hạn từ{' '}
              <strong className="text-title font-semibold text-fg tabular-nums">
                {percent(threshold)}
              </strong>
            </span>
          </div>
          <div>
            <input
              id="engagement-threshold"
              type="range"
              min={0.05}
              max={0.95}
              step={0.01}
              value={threshold}
              className="w-full accent-primary"
              onChange={(event) => setThreshold(Number(event.target.value))}
            />
            <div className="flex justify-between text-caption text-fg-muted tabular-nums">
              <span>5%</span>
              <span>95%</span>
            </div>
          </div>
          {point ? (
            <>
              <EngagementMetricStrip
                label="Kết quả tại ngưỡng đang chọn"
                items={[
                  { label: 'Hội viên bị gắn cờ', value: percent(point.flaggedShare) },
                  { label: 'Phát hiện', value: percent(point.recall), hint: 'Recall' },
                  { label: 'Cảnh báo đúng', value: percent(point.precision), hint: 'Precision' },
                ]}
              />
            </>
          ) : null}
          <p className="text-caption text-fg-muted">
            Tính trên nhóm kiểm định; ngưỡng thấp bắt được nhiều hơn nhưng báo nhầm nhiều hơn.
            Ngưỡng máy đề xuất: {percent(model.trainedThreshold)}
            {model.thresholdSource === 'MANUAL'
              ? ` · đang dùng ngưỡng chỉnh tay ${percent(model.threshold)}`
              : ''}
            .
          </p>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={save.pending || model.thresholdSource === 'TRAINED'}
              onClick={() => void apply(null)}
            >
              Dùng ngưỡng máy đề xuất
            </Button>
            <Button
              loading={save.pending}
              disabled={Math.abs(threshold - model.threshold) < 0.001}
              onClick={() => void apply(Math.round(threshold * 100) / 100)}
            >
              Lưu ngưỡng
            </Button>
          </div>
        </section>
      </div>
    </Panel>
  );
}
