import { Alert, Button, FormDialog, StatusBadge } from '@/shared/ui';

import {
  modelSourceLabel,
  modelStatus,
  percent,
  type EngagementModel,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';

/** Read-only model details; activation and deletion stay with the history controller. */
export function EngagementModelDetails({
  model,
  issue,
  busy,
  error,
  onClose,
  onDelete,
  onActivate,
}: {
  model: EngagementModel;
  issue: string | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onDelete: () => void;
  onActivate: () => void;
}) {
  const status = modelStatus(model);
  const metrics = model.metrics.test;
  const cv = model.metrics?.cross_validation;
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
              <Button loading={busy} disabled={Boolean(issue)} onClick={onActivate}>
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
        {cv && (
          <p className="text-sm text-fg-secondary">
            Kiểm định chéo theo doanh nghiệp · {cv.folds} lượt · AUC trung bình{' '}
            {cv.auc?.toFixed(3) ?? '—'} · Độ lệch chuẩn {cv.auc_std?.toFixed(3) ?? '—'}
          </p>
        )}
        {(model.parameters?.unscorable_rows ?? 0) > 0 && (
          <p className="text-sm text-fg-secondary">
            Đã loại {model.parameters.unscorable_rows?.toLocaleString('vi-VN')} dòng thiếu dữ liệu
            hoạt động trước khi chia tập.
          </p>
        )}
        {issue && !model.isActive && <p className="text-sm text-danger">{issue}</p>}
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            ['Nguồn dữ liệu', modelSourceLabel(model)],
            ['Thuật toán', 'Hồi quy logistic (LR)'],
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
              <caption className="sr-only">Chất lượng hồi quy logistic trên tập kiểm tra</caption>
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
                <tr>
                  <th scope="row" className="px-3 py-3 font-medium text-fg">
                    Hồi quy logistic (LR)
                  </th>
                  <td className="px-3 py-3 tabular-nums">{metrics?.auc?.toFixed(2) ?? '—'}</td>
                  <td className="px-3 py-3 tabular-nums">{metrics?.f1?.toFixed(2) ?? '—'}</td>
                  <td className="px-3 py-3 tabular-nums">{percent(metrics?.precision)}</td>
                  <td className="px-3 py-3 tabular-nums">{percent(metrics?.recall)}</td>
                </tr>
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
