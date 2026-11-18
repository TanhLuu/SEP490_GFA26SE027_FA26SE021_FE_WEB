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
  ALGORITHM_LABELS,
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
  modelStatus,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';
import { EngagementTrainingData } from './EngagementTrainingData';
import { EngagementModelDetails } from './EngagementModelDetails';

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
        min={field.min}
        max={field.max}
        step={field.step}
        hint={field.hint}
        value={String(values[field.key])}
        onChange={(event) =>
          setValues((current) => ({ ...current, [field.key]: Number(event.target.value) }))
        }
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
        tone: 'success',
        text: `Đã huấn luyện ${model.modelVersion}: chọn ${ALGORITHM_LABELS[model.selectedAlgorithm]}, AUC ${metrics.auc?.toFixed(2) ?? '—'}, F1 ${metrics.f1?.toFixed(2) ?? '—'}${model.isActive ? ', đã kích hoạt' : ', đã lưu và chưa kích hoạt'}.`,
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
              hint="Hệ thống chọn ngưỡng đáp ứng cả ba. Nhập 0,60 tương ứng 60%."
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {fields(['targetPrecision', 'minimumRecall', 'maximumFlaggedShare'])}
              </div>
            </TrainStep>
            <TrainStep number={3} title="Thuật toán" hint="LR và RF; hệ thống chọn bản tốt hơn.">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-2.5">
                <p className="min-w-0 text-caption text-fg-secondary tabular-nums">
                  Seed {values.seed} · LR C {values.lrC} · RF {values.rfTrees} cây, sâu{' '}
                  {values.rfMaxDepth}, lá {values.rfMinSamplesLeaf}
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
            description="Seed và cấu hình LR / RF. Có thể giữ giá trị mặc định."
            size="lg"
            onClose={() => setAdvanced(false)}
            footer={
              <div className="flex w-full justify-between gap-2">
                <Button variant="outline" onClick={() => setValues(DEFAULT_PARAMETERS)}>
                  Về tham số mặc định
                </Button>
                <Button onClick={() => setAdvanced(false)}>Xong</Button>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">{fields(['seed', 'lrC'])}</div>
              <div className="grid gap-3 sm:grid-cols-3">
                {fields(['rfTrees', 'rfMaxDepth', 'rfMinSamplesLeaf'])}
              </div>
              <p className="text-caption text-fg-secondary">
                Tách doanh nghiệp thành nhóm học, kiểm định và kiểm tra (70/15/15). Với dữ liệu đã
                đối chiếu, mô hình học từ quan sát cũ và được kiểm tra bằng quan sát mới hơn. Hệ
                thống so sánh LR và RF bằng AUC trên nhóm kiểm định để chọn thuật toán.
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
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<EngagementModel | null>(null);
  const [deletion, setDeletion] = useState<EngagementModel | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(models.length / HISTORY_PAGE_SIZE));
  // A deletion can empty the last page; show the page before it instead.
  const current = Math.min(page, pages);
  const rows = models.slice((current - 1) * HISTORY_PAGE_SIZE, current * HISTORY_PAGE_SIZE);
  const activate = useSubmitAction((signal, id: string) => engagementApi.activate(id, signal));
  const remove = useSubmitAction((signal, id: string) => engagementApi.remove(id, signal));
  const busy = activate.pending || remove.pending;

  async function activateModel(model: EngagementModel) {
    if (busy) return;
    setError(null);
    const outcome = await activate.run(model.id);
    if (outcome.status === 'success') {
      setSelected(null);
      onChanged();
    } else if (outcome.status === 'error') setError(engagementError(outcome.error));
  }

  function confirmDelete(model: EngagementModel) {
    setSelected(null);
    setDeleteError(null);
    setDeletion(model);
  }

  async function deleteModel() {
    if (!deletion || busy) return;
    const outcome = await remove.run(deletion.id);
    if (outcome.status === 'success') {
      setDeletion(null);
      onChanged();
    } else if (outcome.status === 'error') setDeleteError(engagementError(outcome.error));
  }
  return (
    <Panel flush>
      {error ? (
        <div className="p-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}
      {models.length === 0 ? (
        <EmptyBlock
          title="Chưa có mô hình nào"
          description="Huấn luyện mô hình đầu tiên ở khung phía trên."
        />
      ) : (
        <DataTable
          caption="Lịch sử các mô hình phân loại hội viên"
          rows={rows}
          rowKey={(model) => model.id}
          onRowClick={(model) => {
            setError(null);
            setSelected(model);
          }}
          columns={[
            {
              header: 'Phiên bản',
              cell: (model) => (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    title="Xem chi tiết và so sánh LR / RF"
                    onClick={() => {
                      setError(null);
                      setSelected(model);
                    }}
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
              header: 'Thuật toán',
              cell: (model) => (
                <div className="space-y-0.5">
                  <p>{ALGORITHM_LABELS[model.selectedAlgorithm]}</p>
                  <p className="text-caption text-fg-secondary">
                    Ngưỡng {percent(model.threshold)}
                  </p>
                </div>
              ),
            },
            {
              header: 'AUC / F1 (kiểm tra)',
              cell: (model) => {
                const metrics = testMetrics(model);
                return (
                  <span className="whitespace-nowrap tabular-nums">
                    {metrics.auc?.toFixed(2) ?? '—'} / {metrics.f1?.toFixed(2) ?? '—'}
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
                      disabled={busy}
                      onClick={() => void activateModel(model)}
                    >
                      Kích hoạt
                    </Button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Xóa mô hình ${model.modelVersion}`}
                    title={model.isActive ? 'Không thể xóa mô hình đang dùng' : 'Xóa mô hình'}
                    disabled={busy || model.isActive}
                    onClick={() => confirmDelete(model)}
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
          busy={busy}
          error={error}
          onClose={() => setSelected(null)}
          onDelete={() => confirmDelete(selected)}
          onActivate={() => void activateModel(selected)}
        />
      ) : null}
      <ConfirmDialog
        open={deletion !== null}
        title="Xóa mô hình đã huấn luyện?"
        description={
          <div className="space-y-2">
            <p className="break-all font-medium">{deletion?.modelVersion}</p>
            <p>
              Bản huấn luyện và cấu hình sẽ bị xóa vĩnh viễn. Các kết quả phân tích hội viên đã ghi
              nhận vẫn được giữ lại.
            </p>
          </div>
        }
        confirmLabel="Xóa mô hình"
        busy={remove.pending}
        onCancel={() => setDeletion(null)}
        onConfirm={() => void deleteModel()}
      >
        {deleteError ? <Alert tone="danger">{deleteError}</Alert> : null}
      </ConfirmDialog>
    </Panel>
  );
}
