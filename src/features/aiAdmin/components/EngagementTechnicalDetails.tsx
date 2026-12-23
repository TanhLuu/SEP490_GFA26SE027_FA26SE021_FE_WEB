import { percent, testMetrics, type EngagementModel } from '../model/engagementModels';

const score = (value: number | undefined, digits = 2) => value?.toFixed(digits) ?? '—';

/** Statistics behind a trained version, folded away: they are for a report, not for daily decisions. */
export function EngagementTechnicalDetails({ model }: { model: EngagementModel }) {
  const metrics = testMetrics(model);
  const { baseline, cross_validation: cv, data, quality } = model.metrics;
  const checks = quality?.validation;
  return (
    <details className="text-caption text-fg-secondary">
      <summary className="cursor-pointer font-medium text-fg focus-visible:outline-primary">
        Chi tiết kỹ thuật
      </summary>
      <div className="mt-2 space-y-2 leading-relaxed tabular-nums">
        <p>
          Thuật toán: hồi quy logistic (LR). Cảnh báo đúng = Precision, phát hiện = Recall, tính tại
          ngưỡng khi huấn luyện {percent(model.trainedThreshold)}.
        </p>
        <p>
          Trên nhóm kiểm tra: AUC {score(metrics.auc)} · F1 {score(metrics.f1)} · AP{' '}
          {score(metrics.average_precision)}. Đối chứng theo tỷ lệ gia hạn chung: AUC{' '}
          {score(baseline?.test?.auc)} · AP {score(baseline?.test?.average_precision)}.
        </p>
        {cv ? (
          <p>
            Kiểm định chéo theo doanh nghiệp: {cv.folds} lượt · AUC trung bình {score(cv.auc, 3)} ·
            độ lệch chuẩn {score(cv.auc_std, 3)}.
          </p>
        ) : null}
        <p>
          Số mẫu học / kiểm định / kiểm tra: {data?.train?.rows ?? '—'} /{' '}
          {data?.validation?.rows ?? '—'} / {data?.test?.rows ?? '—'}.
        </p>
        {checks?.precision_at_10pct != null ? (
          <p>
            Nếu 10% hội viên không gia hạn, khoảng {percent(checks.precision_at_10pct)} cảnh báo sẽ
            đúng (tình huống giả định, tính trên tập kiểm định).
          </p>
        ) : null}
        {checks?.b2b_recall != null ? (
          <p>
            Khi chỉ có dữ liệu B2B, mô hình phát hiện {percent(checks.b2b_recall)} số hội viên không
            gia hạn trên tập kiểm định.
          </p>
        ) : null}
      </div>
    </details>
  );
}
