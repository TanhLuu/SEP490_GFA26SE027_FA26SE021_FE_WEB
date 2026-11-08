import { useState, type FormEvent } from 'react';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  DataTable,
  EmptyBlock,
  LoadingBlock,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';

import { engagementApi } from '../api/aiAdminApi';
import {
  ALGORITHM_LABELS,
  CSV_COLUMNS,
  SOURCE_LABELS,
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
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';

export function TrainPanel({ onTrained }: { onTrained: () => void }) {
  const [source, setSource] = useState<ModelSource>('SYNTHETIC');
  const [values, setValues] = useState<TrainingParameters>(DEFAULT_PARAMETERS);
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [activate, setActivate] = useState(true);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [pooled, setPooled] = useState<TrainingData | null>(null);
  const loadPooled = useSubmitAction((signal) => engagementApi.trainingData(signal));

  async function choose(next: ModelSource) {
    setSource(next);
    setMessage(null);
    if (next !== 'OBSERVED') return;
    setPooled(null);
    const outcome = await loadPooled.run();
    if (outcome.status === 'success') setPooled(outcome.value);
    else if (outcome.status === 'error')
      setMessage({ tone: 'danger', text: engagementError(outcome.error) });
  }
  const train = useSubmitAction((signal, body: Parameters<typeof engagementApi.train>[0]) =>
    engagementApi.train(body, signal),
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const invalid = parameterErrors(values, source);
    if (invalid) return setMessage({ tone: 'danger', text: invalid });
    if (source === 'CSV' && !csv)
      return setMessage({ tone: 'danger', text: 'Chọn tệp CSV kết quả gia hạn.' });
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
      ...(source === 'CSV' && csv ? { csv: csv.text } : {}),
      ...(source === 'OBSERVED' && pooled ? { csv: pooled.csv } : {}),
    });
    if (outcome.status === 'success') {
      const model = outcome.value;
      const metrics = testMetrics(model);
      setMessage({
        tone: 'success',
        text: `Đã huấn luyện ${model.modelVersion}: chọn ${ALGORITHM_LABELS[model.selectedAlgorithm]}, AUC ${metrics.auc?.toFixed(2) ?? '—'}, F1 ${metrics.f1?.toFixed(2) ?? '—'}${model.isActive ? ', đã kích hoạt' : ''}.`,
      });
      onTrained();
    } else if (outcome.status === 'error')
      setMessage({ tone: 'danger', text: engagementError(outcome.error) });
  }

  return (
    <Panel
      title="Huấn luyện mô hình mới"
      description="Chia doanh nghiệp 70% học, 15% chọn mô hình và ngưỡng, 15% chấm điểm cuối."
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <SelectField
          label="Dữ liệu huấn luyện"
          value={source}
          options={[
            { value: 'SYNTHETIC', label: 'Dữ liệu mô phỏng (để minh họa)' },
            { value: 'OBSERVED', label: 'Dữ liệu thật từ các hiệp hội đồng ý chia sẻ' },
            { value: 'CSV', label: 'Tệp CSV kết quả gia hạn thực tế' },
          ]}
          onChange={(event) => void choose(event.target.value as ModelSource)}
        />
        {source === 'OBSERVED' ? (
          <div className="space-y-2 rounded-lg border border-border p-4 text-body">
            {loadPooled.pending ? (
              <LoadingBlock rows={1} />
            ) : pooled ? (
              <>
                <p className="text-fg">
                  {pooled.associations.toLocaleString('vi-VN')} hiệp hội đồng ý chia sẻ ·{' '}
                  {pooled.rows.toLocaleString('vi-VN')} quan sát của{' '}
                  {pooled.companies.toLocaleString('vi-VN')} doanh nghiệp ·{' '}
                  {pooled.nonRenewals.toLocaleString('vi-VN')} trường hợp không gia hạn
                </p>
                {trainingDataShortfall(pooled) ? (
                  <Alert tone="warning">{trainingDataShortfall(pooled)}</Alert>
                ) : null}
              </>
            ) : null}
            <p className="text-caption text-fg-secondary">
              Mỗi dòng là một hội viên được ghi nhận khoảng 30 ngày trước khi hết kỳ, ghép với kết
              quả gia hạn thật sau đó. Tên và mã doanh nghiệp đã được mã hóa một chiều; chỉ lấy dữ
              liệu của hiệp hội bật “cho phép dùng dữ liệu” trên trang Gợi ý chăm sóc hội viên.
            </p>
          </div>
        ) : null}
        {source === 'CSV' ? (
          <div className="space-y-2 rounded-lg border border-border p-4">
            <input
              type="file"
              accept=".csv,text/csv"
              aria-label="Tệp CSV kết quả gia hạn"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return setCsv(null);
                if (file.size > 2_000_000) {
                  setCsv(null);
                  return setMessage({ tone: 'danger', text: 'Tệp CSV tối đa 2 MB.' });
                }
                setCsv({ name: file.name, text: await file.text() });
              }}
            />
            <p className="text-caption text-fg-secondary">
              Cột bắt buộc: <code>{CSV_COLUMNS}</code>. Để trống số lượt nếu hoạt động không áp
              dụng; non_renewal = 1 nếu hội viên không gia hạn khi hết kỳ.
            </p>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PARAMETER_FIELDS.filter((field) => !(field.syntheticOnly && source !== 'SYNTHETIC')).map(
            (field) => (
              <TextField
                key={field.key}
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
            ),
          )}
        </div>
        <CheckboxField
          label="Kích hoạt ngay sau khi huấn luyện"
          checked={activate}
          onChange={setActivate}
        />
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
        <div className="flex gap-2">
          <Button type="submit" loading={train.pending}>
            Huấn luyện
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={train.pending}
            onClick={() => setValues(DEFAULT_PARAMETERS)}
          >
            Về tham số mặc định
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function HistoryPanel({
  models,
  onChanged,
}: {
  models: EngagementModel[];
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const activate = useSubmitAction((signal, id: string) => engagementApi.activate(id, signal));
  return (
    <Panel
      title="Lịch sử huấn luyện"
      description="50 lần gần nhất. Kích hoạt bản khác có hiệu lực từ lần phân loại tiếp theo."
      flush
    >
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
          rows={models}
          rowKey={(model) => model.id}
          columns={[
            {
              header: 'Phiên bản',
              cell: (model) => (
                <div className="space-y-1">
                  <p className="font-medium text-fg">{model.modelVersion}</p>
                  <p className="text-caption text-fg-muted">{when(model.trainedAt)}</p>
                </div>
              ),
            },
            {
              header: 'Dữ liệu',
              cell: (model) => (
                <span>
                  {SOURCE_LABELS[model.source]} · {model.trainingRows.toLocaleString('vi-VN')} dòng,{' '}
                  {model.positiveRows.toLocaleString('vi-VN')} không gia hạn
                </span>
              ),
            },
            { header: 'Mô hình chọn', cell: (model) => ALGORITHM_LABELS[model.selectedAlgorithm] },
            {
              header: 'AUC / F1 (kiểm tra)',
              cell: (model) => {
                const lr = model.metrics.logistic_regression?.test;
                const rf = model.metrics.random_forest?.test;
                return (
                  <span className="text-caption">
                    LR {lr?.auc?.toFixed(2) ?? '—'} / {lr?.f1?.toFixed(2) ?? '—'} · RF{' '}
                    {rf?.auc?.toFixed(2) ?? '—'} / {rf?.f1?.toFixed(2) ?? '—'}
                  </span>
                );
              },
            },
            { header: 'Ngưỡng', cell: (model) => percent(model.threshold) },
            {
              header: 'Trạng thái',
              align: 'right',
              cell: (model) =>
                model.isActive ? (
                  <StatusBadge label="Đang dùng" tone="success" />
                ) : (
                  <Button
                    variant="outline"
                    disabled={activate.pending}
                    onClick={async () => {
                      setError(null);
                      const outcome = await activate.run(model.id);
                      if (outcome.status === 'success') onChanged();
                      else if (outcome.status === 'error') setError(engagementError(outcome.error));
                    }}
                  >
                    Kích hoạt
                  </Button>
                ),
            },
          ]}
        />
      )}
    </Panel>
  );
}
