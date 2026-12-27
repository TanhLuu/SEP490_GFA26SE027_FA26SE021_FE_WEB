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
  qualityItems,
  type EngagementModel,
  type EngagementSchedule,
  type EngagementScheduleChange,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';
import { EngagementMetricStrip } from './EngagementMetricStrip';
import { EngagementTechnicalDetails } from './EngagementTechnicalDetails';

/**
 * Super Admin page body: the shipped model with its test results and alert threshold (read only), and
 * the schedule as a one-line summary edited in a dialog.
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
        <ModelPanel model={model.data} />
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
      <div className="management-form-actions">
        <Button type="submit" loading={save.pending}>
          Lưu lịch chạy
        </Button>
      </div>
    </form>
  );
}

function ModelPanel({ model }: { model: EngagementModel }) {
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
      <section aria-labelledby="engagement-metrics" className="min-w-0 space-y-3">
        <h3 id="engagement-metrics" className="text-body font-semibold text-fg">
          Mô hình đoán đúng đến đâu?
        </h3>
        <EngagementMetricStrip label="Kết quả kiểm tra" items={qualityItems(model)} />
        <p className="text-caption text-fg-secondary">
          Gắn cờ “Cần quan tâm” khi xác suất không gia hạn từ{' '}
          <strong className="font-semibold text-fg tabular-nums">{percent(model.threshold)}</strong>
          . Mức này được chọn khi huấn luyện và dùng chung cho mọi hiệp hội.
        </p>
        <EngagementTechnicalDetails model={model} />
      </section>
    </Panel>
  );
}
