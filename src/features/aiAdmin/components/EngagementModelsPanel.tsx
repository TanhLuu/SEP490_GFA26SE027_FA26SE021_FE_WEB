import { useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  DetailList,
  FormDialog,
  LoadingBlock,
  Panel,
  TextField,
} from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';

import { engagementApi } from '../api/aiAdminApi';
import {
  engagementError,
  modelSourceLabel,
  percent,
  pointAt,
  qualityItems,
  type EngagementModel,
  type EngagementSchedule,
  type EngagementScheduleChange,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';
import { EngagementMetricStrip } from './EngagementMetricStrip';
import { EngagementTechnicalDetails } from './EngagementTechnicalDetails';

/**
 * Super Admin page body: the shipped model with its test results, the alert threshold shared by every
 * association, and the schedule as a one-line summary edited in a dialog.
 */
export function EngagementModelsPanel() {
  const model = useAsyncResource(engagementApi.model);
  const schedule = useAsyncResource(engagementApi.schedule);
  const [notice, setNotice] = useState<string | null>(null);

  function saved(text: string) {
    setNotice(text);
    schedule.reload();
  }
  return (
    <div className="flex flex-col gap-4">
      {schedule.data ? <ScheduleSummary data={schedule.data} onSaved={saved} /> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {/* ResourceStatus always renders a wrapper; only mount it with an error so the gap stays even. */}
      {model.error ? <ResourceStatus {...model} errorMessage={engagementError} /> : null}
      {schedule.error ? <ResourceStatus {...schedule} errorMessage={engagementError} /> : null}
      {model.data ? (
        <ModelPanel model={model.data} schedule={schedule.data} onSaved={saved} />
      ) : model.status === 'loading' ? (
        <LoadingBlock />
      ) : null}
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

function ScheduleSummary({
  data,
  onSaved,
}: {
  data: EngagementSchedule;
  onSaved: (notice: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 text-caption text-fg-secondary">
        <span className="font-semibold text-fg">Tự phân loại:</span> {scheduleText(data)}
      </p>
      <Button
        variant="outline"
        className="min-h-9! shrink-0 px-3! py-1!"
        onClick={() => setOpen(true)}
      >
        Chỉnh lịch
      </Button>
      {open ? (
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
              setOpen(false);
              onSaved('Đã lưu lịch tự phân loại.');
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
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal, body: EngagementScheduleChange) =>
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
      setError('Khoảng cách chạy từ 1 đến 168 giờ, giờ chạy từ 0 đến 23.');
      return;
    }
    const outcome = await save.run({
      enabled,
      intervalHours,
      runAtHour,
      threshold: data.threshold,
      version: data.version,
    });
    if (outcome.status === 'success') onSaved();
    else if (outcome.status === 'error') setError(engagementError(outcome.error));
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
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex justify-end">
        <Button type="submit" loading={save.pending}>
          Lưu lịch chạy
        </Button>
      </div>
    </form>
  );
}

function ModelPanel({
  model,
  schedule,
  onSaved,
}: {
  model: EngagementModel;
  schedule: EngagementSchedule | null | undefined;
  onSaved: (notice: string) => void;
}) {
  return (
    <Panel
      title="Mô hình đang dùng"
      description={
        <span className="text-caption">
          {modelSourceLabel(model)} · huấn luyện {when(model.trainedAt)} ·{' '}
          <span className="break-all text-fg-muted">{model.modelVersion}</span>
        </span>
      }
    >
      {model.synthetic ? (
        <Alert tone="warning">
          Mô hình học từ dữ liệu mô phỏng. Các con số dưới đây đo trên dữ liệu mô phỏng, chưa phải
          kết quả với hội viên thật.
        </Alert>
      ) : null}
      {/* Test quality on the left, the threshold the SA tunes on the right. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="engagement-metrics" className="min-w-0 space-y-3">
          <h3 id="engagement-metrics" className="text-body font-semibold text-fg">
            Mô hình đoán đúng đến đâu?
          </h3>
          <EngagementMetricStrip label="Kết quả kiểm tra" items={qualityItems(model)} />
          <EngagementTechnicalDetails model={model} />
        </section>
        {schedule ? (
          <ThresholdForm
            key={schedule.version}
            model={model}
            schedule={schedule}
            onSaved={onSaved}
          />
        ) : null}
      </div>
    </Panel>
  );
}

function ThresholdForm({
  model,
  schedule,
  onSaved,
}: {
  model: EngagementModel;
  schedule: EngagementSchedule;
  onSaved: (notice: string) => void;
}) {
  const applied = schedule.threshold ?? model.threshold;
  const [threshold, setThreshold] = useState(applied);
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal, value: number | null) => {
    const { enabled, intervalHours, runAtHour, version } = schedule;
    return engagementApi.updateSchedule(
      { enabled, intervalHours, runAtHour, version, threshold: value },
      signal,
    );
  });
  const point = pointAt(model.thresholdCurve, threshold);

  async function apply(value: number | null) {
    setError(null);
    const outcome = await save.run(value);
    if (outcome.status === 'success')
      onSaved(
        `Đã lưu ngưỡng ${percent(outcome.value.threshold ?? model.threshold)} cho mọi hiệp hội. Áp dụng từ lần phân loại tiếp theo.`,
      );
    else if (outcome.status === 'error') setError(engagementError(outcome.error));
  }

  return (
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
        <EngagementMetricStrip
          label="Kết quả tại ngưỡng đang chọn"
          items={[
            { label: 'Hội viên bị gắn cờ', value: percent(point.flaggedShare) },
            { label: 'Phát hiện', value: percent(point.recall) },
            { label: 'Cảnh báo đúng', value: percent(point.precision) },
          ]}
        />
      ) : null}
      <p className="text-caption text-fg-muted">
        Ngưỡng thấp thì phát hiện được nhiều hơn nhưng cũng báo nhầm nhiều hơn. Ngưỡng này dùng
        chung cho mọi hiệp hội. Mức đề xuất: {percent(model.threshold)}. Số ở mục này là ước tính
        trên nhóm dữ liệu dùng để chọn ngưỡng, nên lệch vài phần trăm so với kết quả kiểm tra.
      </p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          disabled={save.pending || schedule.threshold === null}
          onClick={() => void apply(null)}
        >
          Dùng mức đề xuất
        </Button>
        <Button
          loading={save.pending}
          disabled={Math.abs(threshold - applied) < 0.001}
          onClick={() => void apply(Math.round(threshold * 100) / 100)}
        >
          Lưu ngưỡng
        </Button>
      </div>
    </section>
  );
}
