import { Alert, Button, FormDialog, StatusBadge } from '@/shared/ui';

import {
  ALGORITHM_LABELS,
  modelSourceLabel,
  modelStatus,
  percent,
  type EngagementModel,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';

/** Read-only model details; activation and deletion stay with the history controller. */
export function EngagementModelDetails({
  model,
  busy,
  error,
  onClose,
  onDelete,
  onActivate,
}: {
  model: EngagementModel;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onDelete: () => void;
  onActivate: () => void;
}) {
  const status = modelStatus(model);
  return (
    <FormDialog
      open
      title="Chi tiết mô hình"
      description={`Huấn luyện lúc ${when(model.trainedAt)}`}
      size="xl"
      busy={busy}
      onClose={onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <Button variant="danger-outline" disabled={busy || model.isActive} onClick={onDelete}>
            Xóa mô hình
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Đóng
            </Button>
            {!model.isActive ? (
              <Button loading={busy} onClick={onActivate}>
                Kích hoạt
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="min-w-0 break-all text-body font-semibold text-fg">{model.modelVersion}</p>
          <StatusBadge {...status} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            ['Nguồn dữ liệu', modelSourceLabel(model)],
            ['Thuật toán được chọn', ALGORITHM_LABELS[model.selectedAlgorithm]],
            [
              'Dữ liệu học',
              `${model.trainingRows.toLocaleString('vi-VN')} dòng · ${model.positiveRows.toLocaleString('vi-VN')} không gia hạn`,
            ],
            ['Ngưỡng gắn cờ', percent(model.threshold)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-caption text-fg-secondary">{label}</dt>
              <dd className="mt-1 text-body font-medium text-fg">{value}</dd>
            </div>
          ))}
        </dl>
        <section className="space-y-3" aria-label="So sánh kết quả kiểm tra">
          <h3 className="text-body font-semibold text-fg">So sánh kết quả kiểm tra</h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[30rem] text-left text-caption">
              <caption className="sr-only">Chất lượng LR và RF trên tập kiểm tra</caption>
              <thead className="bg-subtle text-fg-secondary">
                <tr>
                  {['Thuật toán', 'AUC', 'F1', 'Cảnh báo đúng', 'Phát hiện'].map((label) => (
                    <th key={label} scope="col" className="px-3 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(['logistic_regression', 'random_forest'] as const).map((algorithm) => {
                  const metrics = model.metrics[algorithm]?.test;
                  return (
                    <tr
                      key={algorithm}
                      className={algorithm === model.selectedAlgorithm ? 'bg-primary/5' : ''}
                    >
                      <th scope="row" className="px-3 py-3 font-medium text-fg">
                        {ALGORITHM_LABELS[algorithm]}
                        {algorithm === model.selectedAlgorithm ? (
                          <span className="mt-1 block text-caption text-primary">Được chọn</span>
                        ) : null}
                      </th>
                      <td className="px-3 py-3 tabular-nums">{metrics?.auc?.toFixed(2) ?? '—'}</td>
                      <td className="px-3 py-3 tabular-nums">{metrics?.f1?.toFixed(2) ?? '—'}</td>
                      <td className="px-3 py-3 tabular-nums">{percent(metrics?.precision)}</td>
                      <td className="px-3 py-3 tabular-nums">{percent(metrics?.recall)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-caption text-fg-secondary">
            Cảnh báo đúng = Precision; phát hiện = Recall. Các chỉ số được ghi nhận ở ngưỡng khi
            huấn luyện.
          </p>
        </section>
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>
    </FormDialog>
  );
}
