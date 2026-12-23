import { useState, type FormEvent, type ReactNode } from 'react';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  FormDialog,
  Icon,
  LoadingBlock,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';

import { engagementApi } from '../api/aiAdminApi';
import {
  DEFAULT_PARAMETERS,
  PARAMETER_FIELDS,
  engagementError,
  parameterErrors,
  percent,
  testMetrics,
  type EngagementModel,
  type ModelSource,
  type TrainingData,
  type TrainingParameters,
  trainingDataShortfall,
  modelSourceLabel,
  activationIssue,
  modelStatus,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';
import { EngagementTrainingData } from './EngagementTrainingData';
import { EngagementModelDetails } from './EngagementModelDetails';

function inputValue(value: number, percentage?: boolean) {
  if (Number.isNaN(value)) return '';
  return String(percentage ? Math.round(value * 1000) / 10 : value);
}

export function TrainPanel({ onTrained }: { onTrained: () => void }) {
  const [source, setSource] = useState<ModelSource>('OBSERVED');
  const [values, setValues] = useState<TrainingParameters>(DEFAULT_PARAMETERS);
  const [activate, setActivate] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const loadPooled = useAsyncResource(engagementApi.trainingData);
  const pooled: TrainingData | null = loadPooled.data ?? null;

  function choose(next: ModelSource) {
    setSource(next);
    setMessage(null);
    if (next !== 'OBSERVED') return;
    loadPooled.reload();
  }
  const train = useSubmitAction((signal, body: Parameters<typeof engagementApi.train>[0]) =>
    engagementApi.train(body, signal),
  );

  function fields(keys: readonly (keyof TrainingParameters)[]) {
    return PARAMETER_FIELDS.filter((field) => keys.includes(field.key)).map((field) => (
      <TextField
        key={field.key}
        // Fields side by side share the grid's rows (label, input, hint): a label that wraps to two
        // lines raises its whole row, so the inputs and hints stay level.
        className="row-span-3 grid! grid-rows-subgrid [&>label]:self-end"
        label={field.label}
        type="number"
        min={field.percent ? field.min * 100 : field.min}
        max={field.percent ? field.max * 100 : field.max}
        step={field.percent ? 1 : field.step}
        hint={field.hint}
        value={inputValue(values[field.key], field.percent)}
        onChange={(event) => {
          // An emptied box stays empty (and is refused on submit) instead of turning into 0.
          const typed = event.target.value === '' ? Number.NaN : Number(event.target.value);
          setValues((current) => ({
            ...current,
            [field.key]: field.percent ? typed / 100 : typed,
          }));
        }}
      />
    ));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const invalid = parameterErrors(values, source);
    if (invalid) return setMessage({ tone: 'danger', text: invalid });
    if (source === 'OBSERVED') {
      const shortfall = pooled
        ? trainingDataShortfall(pooled)
        : 'Đang tải dữ liệu từ các hiệp hội.';
      if (shortfall) return setMessage({ tone: 'danger', text: shortfall });
    }
    const outcome = await train.run({
      source,
      activate,
      parameters: values,
    });
    if (outcome.status === 'success') {
      const model = outcome.value;
      const metrics = testMetrics(model);
      setMessage({
        tone: activate && !model.isActive ? 'danger' : 'success',
        text: `Đã huấn luyện xong: cảnh báo đúng ${percent(metrics.precision)}, phát hiện ${percent(metrics.recall)}. ${model.isActive ? 'Mô hình mới đang được dùng.' : activate ? 'Mô hình mới chưa đủ điều kiện nên vẫn giữ mô hình cũ.' : 'Mở “Lịch sử huấn luyện” để kích hoạt.'}`,
      });
      onTrained();
    } else if (outcome.status === 'error')
      setMessage({ tone: 'danger', text: engagementError(outcome.error) });
  }

  const observedBlocked =
    source === 'OBSERVED' &&
    (!pooled ||
      Boolean(trainingDataShortfall(pooled)) ||
      loadPooled.status === 'loading' ||
      Boolean(loadPooled.error));

  return (
    <Panel>
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        {/* Two columns so the whole form fits one screen: data left, targets and algorithm right. */}
        <div className="grid gap-6 lg:grid-cols-2">
          <TrainStep number={1} title="Dữ liệu" hint="Nguồn mô hình học và được kiểm tra.">
            <div>
              <SelectField
                label="Nguồn dữ liệu"
                value={source}
                options={[
                  { value: 'OBSERVED', label: 'Dữ liệu thật từ các hiệp hội đồng ý chia sẻ' },
                  { value: 'SYNTHETIC', label: 'Dữ liệu mô phỏng (để minh họa)' },
                ]}
                onChange={(event) => void choose(event.target.value as ModelSource)}
              />
            </div>
            {source === 'OBSERVED' ? (
              loadPooled.status === 'loading' ? (
                <LoadingBlock rows={1} />
              ) : loadPooled.error ? (
                <Alert tone="danger">{engagementError(loadPooled.error)}</Alert>
              ) : pooled ? (
                <EngagementTrainingData data={pooled} />
              ) : null
            ) : (
              <p className="text-caption text-fg-secondary">
                Chỉ số đánh giá phản ánh nguồn dữ liệu đã chọn. Kết quả trên dữ liệu mô phỏng không
                đại diện cho độ chính xác trên hội viên thực tế.
              </p>
            )}
            {source === 'SYNTHETIC' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {fields(['companies', 'observationsPerCompany'])}
              </div>
            ) : null}
          </TrainStep>
          <div className="space-y-6 lg:border-l lg:border-border lg:pl-6">
            <TrainStep
              number={2}
              title="Mục tiêu cảnh báo"
              hint="Hệ thống tự chọn ngưỡng đạt cả ba mục tiêu."
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {fields(['targetPrecision', 'minimumRecall', 'maximumFlaggedShare'])}
              </div>
            </TrainStep>
            <TrainStep number={3} title="Tùy chọn nâng cao" hint="Không bắt buộc.">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-2.5">
                <p className="min-w-0 text-caption text-fg-secondary">
                  {values.seed === DEFAULT_PARAMETERS.seed && values.lrC === DEFAULT_PARAMETERS.lrC
                    ? 'Đang dùng giá trị mặc định'
                    : 'Đã chỉnh khác mặc định'}
                </p>
                <Button
                  variant="outline"
                  className="min-h-8! shrink-0 px-3! py-1!"
                  onClick={() => setAdvanced(true)}
                >
                  Tham số nâng cao
                </Button>
              </div>
            </TrainStep>
          </div>
        </div>
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
        {advanced ? (
          <FormDialog
            open
            title="Tham số thuật toán"
            description="Seed và cấu hình LR. Có thể giữ giá trị mặc định."
            size="lg"
            onClose={() => setAdvanced(false)}
            footer={
              <div className="flex w-full justify-between gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    setValues((current) => ({
                      ...current,
                      seed: DEFAULT_PARAMETERS.seed,
                      lrC: DEFAULT_PARAMETERS.lrC,
                    }))
                  }
                >
                  Về tham số mặc định
                </Button>
                <Button onClick={() => setAdvanced(false)}>Xong</Button>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">{fields(['seed', 'lrC'])}</div>
              <p className="text-caption text-fg-secondary">
                Hệ thống kiểm định chéo theo doanh nghiệp. Trước khi kích hoạt, hệ thống kiểm tra
                thêm các trường hợp thiếu dữ liệu và thay đổi số lần tham gia sự kiện.
              </p>
            </div>
          </FormDialog>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <CheckboxField
            label="Dùng mô hình này ngay sau khi huấn luyện"
            checked={activate}
            onChange={setActivate}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={train.pending} disabled={observedBlocked}>
              Huấn luyện
            </Button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

/** One numbered step of the training form: its name and hint above its inputs. */
function TrainStep({
  number,
  title,
  hint,
  children,
}: {
  number: number;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 className="flex items-center gap-2 text-body font-semibold text-fg">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold text-primary">
            {number}
          </span>
          {title}
        </h3>
        <p className="text-caption text-fg-secondary">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/** Rows of one history page: with the tab bar and the panel header they fit a laptop screen. */
const HISTORY_PAGE_SIZE = 5;

export function HistoryPanel({
  models,
  onChanged,
}: {
  models: EngagementModel[];
  onChanged: (notice: string) => void;
}) {
  const active = models.find((model) => model.isActive);
  const [selected, setSelected] = useState<EngagementModel | null>(null);
  const [action, setAction] = useState<{
    kind: 'activate' | 'remove';
    model: EngagementModel;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(models.length / HISTORY_PAGE_SIZE));
  // A deletion can empty the last page; show the page before it instead.
  const current = Math.min(page, pages);
  const rows = models.slice((current - 1) * HISTORY_PAGE_SIZE, current * HISTORY_PAGE_SIZE);
  const submit = useSubmitAction((signal, request: NonNullable<typeof action>): Promise<unknown> =>
    request.kind === 'activate'
      ? engagementApi.activate(request.model.id, signal)
      : engagementApi.remove(request.model.id, signal),
  );
  const busy = submit.pending;
  const activating = action?.kind === 'activate';

  /** Both actions reach every association, so each is confirmed first. */
  function ask(kind: 'activate' | 'remove', model: EngagementModel) {
    setSelected(null);
    setError(null);
    setAction({ kind, model });
  }

  async function confirm() {
    if (!action || busy) return;
    const outcome = await submit.run(action);
    if (outcome.status === 'success') {
      setAction(null);
      onChanged(
        activating
          ? 'Đã kích hoạt mô hình. Áp dụng từ lần phân loại tiếp theo.'
          : 'Đã xóa mô hình.',
      );
    } else if (outcome.status === 'error') setError(engagementError(outcome.error));
  }
  return (
    <Panel flush>
      {models.length === 0 ? (
        <EmptyBlock
          title="Chưa có mô hình nào"
          description="Mở “Huấn luyện mới” để tạo mô hình đầu tiên."
        />
      ) : (
        <DataTable
          caption="Lịch sử các mô hình phân loại hội viên"
          rows={rows}
          rowKey={(model) => model.id}
          onRowClick={setSelected}
          columns={[
            {
              header: 'Phiên bản',
              cell: (model) => (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    title="Xem chi tiết mô hình"
                    onClick={() => setSelected(model)}
                    className="max-w-72 break-all text-left text-body font-semibold text-primary hover:underline focus-visible:outline-primary"
                  >
                    {model.modelVersion}
                  </button>
                  <p className="text-caption text-fg-muted">{when(model.trainedAt)}</p>
                </div>
              ),
            },
            {
              header: 'Dữ liệu',
              cell: (model) => (
                <div className="min-w-36 space-y-0.5">
                  <p>{modelSourceLabel(model)}</p>
                  <p className="text-caption text-fg-secondary">
                    {model.trainingRows.toLocaleString('vi-VN')} dòng ·{' '}
                    {model.positiveRows.toLocaleString('vi-VN')} không gia hạn
                  </p>
                </div>
              ),
            },
            {
              header: 'Ngưỡng',
              cell: (model) => percent(model.threshold),
            },
            {
              header: 'Cảnh báo đúng / Phát hiện',
              cell: (model) => {
                const metrics = testMetrics(model);
                return (
                  <span className="whitespace-nowrap tabular-nums">
                    {percent(metrics.precision)} / {percent(metrics.recall)}
                  </span>
                );
              },
            },
            {
              header: 'Trạng thái',
              cell: (model) => <StatusBadge {...modelStatus(model)} />,
            },
            {
              header: '',
              align: 'right',
              cell: (model) => (
                <div className="flex items-center justify-end gap-1">
                  {!model.isActive ? (
                    <Button
                      variant="outline"
                      className="min-h-8! px-3! py-1!"
                      disabled={busy || Boolean(activationIssue(model, active))}
                      title={activationIssue(model, active) ?? undefined}
                      onClick={() => ask('activate', model)}
                    >
                      Kích hoạt
                    </Button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Xóa mô hình ${model.modelVersion}`}
                    title={model.isActive ? 'Không thể xóa mô hình đang dùng' : 'Xóa mô hình'}
                    disabled={busy || model.isActive}
                    onClick={() => ask('remove', model)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-danger/10 hover:text-danger focus-visible:outline-primary disabled:invisible"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {models.length > HISTORY_PAGE_SIZE ? (
        <div className="border-t border-border">
          <Pagination
            page={current}
            totalPages={pages}
            totalCount={models.length}
            disabled={busy}
            onPageChange={setPage}
          />
        </div>
      ) : null}
      {selected ? (
        <EngagementModelDetails
          model={selected}
          issue={activationIssue(selected, active)}
          onClose={() => setSelected(null)}
          onDelete={() => ask('remove', selected)}
          onActivate={() => ask('activate', selected)}
        />
      ) : null}
      <ConfirmDialog
        open={action !== null}
        title={activating ? 'Dùng mô hình này cho mọi hiệp hội?' : 'Xóa mô hình đã huấn luyện?'}
        description={
          <>
            <p className="break-all font-medium">{action?.model.modelVersion}</p>
            <p>
              {activating
                ? 'Từ lần phân loại tiếp theo, mọi hiệp hội sẽ dùng mô hình này thay cho mô hình hiện tại.'
                : 'Bản huấn luyện này sẽ bị xóa vĩnh viễn. Các kết quả phân tích hội viên đã có vẫn được giữ lại.'}
            </p>
          </>
        }
        confirmLabel={activating ? 'Kích hoạt' : 'Xóa mô hình'}
        confirmVariant={activating ? 'primary' : 'danger'}
        busy={busy}
        onCancel={() => setAction(null)}
        onConfirm={() => void confirm()}
      >
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </ConfirmDialog>
    </Panel>
  );
}
