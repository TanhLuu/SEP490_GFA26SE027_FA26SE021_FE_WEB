import { useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  DetailList,
  LoadingBlock,
  Panel,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';

import { engagementApi } from '../api/aiAdminApi';
import {
  ALGORITHM_LABELS,
  engagementError,
  percent,
  pointAt,
  testMetrics,
  type EngagementModel,
  type EngagementSchedule,
} from '../model/engagementModels';
import { TrainPanel, HistoryPanel } from './EngagementTraining';
import { when } from '../model/engagementLabels';

/** Super Admin page body: the active model first, then the schedule, training and history. */
export function EngagementModelsPanel() {
  const models = useAsyncResource(engagementApi.models);
  const active = models.data?.find((model) => model.isActive) ?? null;
  return (
    <div className="flex flex-col gap-6">
      <Alert tone="info">
        Mô hình xếp hội viên vào nhóm “Cần quan tâm”, “Bình thường” hoặc “Chưa đủ dữ liệu” theo khả
        năng không gia hạn. Hệ thống huấn luyện cả Hồi quy logistic (LR) và Rừng ngẫu nhiên (RF),
        chọn mô hình có AUC cao hơn; lý do hiển thị cho hiệp hội luôn lấy từ LR.
      </Alert>
      {/* ResourceStatus always renders a wrapper; only mount it with an error so the gap stays even. */}
      {models.error ? <ResourceStatus {...models} errorMessage={engagementError} /> : null}
      {models.data ? (
        active ? (
          <ActiveModelPanel
            key={`${active.id}:${active.threshold}`}
            model={active}
            onChanged={models.reload}
          />
        ) : (
          <Alert tone="warning">
            Chưa có mô hình đang dùng: trang của hiệp hội chưa phân loại được hội viên. Huấn luyện
            và kích hoạt một mô hình bên dưới.
          </Alert>
        )
      ) : models.status === 'loading' ? (
        <LoadingBlock />
      ) : null}
      {/* On wide screens training and the schedule sit side by side; history keeps the full width. */}
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        {models.data ? <TrainPanel onTrained={models.reload} /> : null}
        <SchedulePanel />
      </div>
      {models.data ? <HistoryPanel models={models.data} onChanged={models.reload} /> : null}
    </div>
  );
}

function SchedulePanel() {
  const schedule = useAsyncResource(engagementApi.schedule);
  return (
    <Panel
      title="Lịch tự phân loại"
      description="Áp dụng cho mọi hiệp hội có gói “Phân tích nâng cao”. Hiệp hội vẫn có thể bấm “Đánh giá lại” bất cứ lúc nào."
      actions={
        schedule.data ? (
          <StatusBadge
            label={schedule.data.enabled ? 'Đang bật' : 'Đang tắt'}
            tone={schedule.data.enabled ? 'success' : 'neutral'}
          />
        ) : null
      }
    >
      <ResourceStatus {...schedule} errorMessage={engagementError} />
      {schedule.data ? (
        <ScheduleForm key={schedule.data.version} data={schedule.data} onSaved={schedule.reload} />
      ) : schedule.status === 'loading' ? (
        <LoadingBlock />
      ) : null}
    </Panel>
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
      <div className="border-t border-border" />
      <CheckboxField label="Tự động phân loại theo lịch" checked={enabled} onChange={setEnabled} />
      {/* Short numbers: a readable width at full panel width, stacked in the narrow side column. */}
      <div className="grid gap-4 sm:max-w-xl sm:grid-cols-2 2xl:max-w-none 2xl:grid-cols-1">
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
          label="Giờ chạy (giờ Việt Nam)"
          type="number"
          min={0}
          max={23}
          value={hour}
          disabled={!daily}
          hint={daily ? 'Dùng khi chạy theo ngày' : 'Chỉ dùng khi khoảng cách là bội số của 24 giờ'}
          onChange={(event) => setHour(event.target.value)}
        />
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div>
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

  async function apply(value: number | null) {
    setError(null);
    const outcome = await save.run(value);
    if (outcome.status === 'success') onChanged();
    else if (outcome.status === 'error') setError(engagementError(outcome.error));
  }

  return (
    <Panel
      title="Mô hình đang dùng"
      description={`${ALGORITHM_LABELS[model.selectedAlgorithm]} · phiên bản ${model.modelVersion} · huấn luyện ${when(model.trainedAt)}`}
    >
      {model.synthetic ? (
        <Alert tone="warning">
          Mô hình học trên dữ liệu mô phỏng: chỉ để minh họa cách phân loại. Khi có lịch sử gia hạn
          thật, hãy huấn luyện lại bằng tệp CSV.
        </Alert>
      ) : null}
      {/* Test-set quality on the left, the threshold the SA tunes on the right. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="engagement-metrics" className="flex flex-col gap-3">
          <h3 id="engagement-metrics" className="text-body font-semibold text-fg">
            Chất lượng trên tập kiểm tra
          </h3>
          <dl className="grid grid-cols-2 gap-3">
            {[
              ['AUC', metrics.auc?.toFixed(2) ?? '—'],
              ['F1', metrics.f1?.toFixed(2) ?? '—'],
              ['Độ chính xác', percent(metrics.precision)],
              ['Độ phủ', percent(metrics.recall)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border bg-subtle/40 px-4 py-3">
                <dt className="text-caption text-fg-secondary">{label}</dt>
                <dd className="mt-0.5 text-title font-semibold text-fg tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="flex flex-col gap-3 lg:border-l lg:border-border lg:pl-6">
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
              min={0.2}
              max={0.8}
              step={0.02}
              value={threshold}
              className="w-full accent-primary"
              onChange={(event) => setThreshold(Number(event.target.value))}
            />
            <div className="flex justify-between text-caption text-fg-muted tabular-nums">
              <span>20%</span>
              <span>80%</span>
            </div>
          </div>
          {point ? (
            <>
              <dl className="grid grid-cols-3 gap-3">
                {[
                  ['Hội viên bị gắn cờ', percent(point.flaggedShare)],
                  ['Bắt được người thật sự bỏ', percent(point.recall)],
                  ['Gắn cờ đúng', percent(point.precision)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border px-3 py-2">
                    <dt className="text-caption text-fg-secondary">{label}</dt>
                    <dd className="font-semibold text-fg tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-caption text-fg-secondary">
                Tính trên nhóm doanh nghiệp kiểm định. Ngưỡng thấp bắt được nhiều hơn nhưng báo nhầm
                nhiều hơn.
              </p>
            </>
          ) : null}
          <p className="text-caption text-fg-muted">
            Ngưỡng máy đề xuất khi huấn luyện: {percent(model.trainedThreshold)}
            {model.thresholdSource === 'MANUAL'
              ? ` · đang dùng ngưỡng chỉnh tay ${percent(model.threshold)}`
              : ''}
          </p>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap gap-2">
            <Button
              loading={save.pending}
              disabled={Math.abs(threshold - model.threshold) < 0.001}
              onClick={() => void apply(Math.round(threshold * 100) / 100)}
            >
              Lưu ngưỡng
            </Button>
            <Button
              variant="outline"
              disabled={save.pending || model.thresholdSource === 'TRAINED'}
              onClick={() => void apply(null)}
            >
              Dùng ngưỡng máy đề xuất
            </Button>
          </div>
        </section>
      </div>
    </Panel>
  );
}
