import { Button, FormDialog, StatusBadge } from '@/shared/ui';

import {
  modelSourceLabel,
  modelStatus,
  percent,
  qualityItems,
  type EngagementModel,
} from '../model/engagementModels';
import { when } from '../model/engagementLabels';
import { EngagementMetricStrip } from './EngagementMetricStrip';
import { EngagementTechnicalDetails } from './EngagementTechnicalDetails';

/** Read-only model details; activation and deletion stay with the history controller. */
export function EngagementModelDetails({
  model,
  issue,
  onClose,
  onDelete,
  onActivate,
}: {
  model: EngagementModel;
  issue: string | null;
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
      onClose={onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <Button variant="danger-outline" disabled={model.isActive} onClick={onDelete}>
            Xóa mô hình
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            {!model.isActive ? (
              <Button disabled={Boolean(issue)} onClick={onActivate}>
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
            [
              'Dữ liệu học',
              `${model.trainingRows.toLocaleString('vi-VN')} dòng · ${model.positiveRows.toLocaleString('vi-VN')} không gia hạn`,
            ],
            ['Ngưỡng gắn cờ “Cần quan tâm”', percent(model.threshold)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-caption text-fg-secondary">{label}</dt>
              <dd className="mt-1 text-body font-medium text-fg">{value}</dd>
            </div>
          ))}
        </dl>
        <section className="space-y-3" aria-label="Kết quả kiểm tra">
          <h3 className="text-body font-semibold text-fg">Kết quả kiểm tra</h3>
          <EngagementMetricStrip items={qualityItems(model)} />
        </section>
        <EngagementTechnicalDetails model={model} />
      </div>
    </FormDialog>
  );
}
