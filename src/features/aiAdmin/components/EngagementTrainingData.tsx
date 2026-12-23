import { Alert, StatusBadge } from '@/shared/ui';

import { trainingDataShortfall, type TrainingData } from '../model/engagementModels';
import { EngagementMetricStrip } from './EngagementMetricStrip';

/** Dataset counts and provenance stay separate from model tuning. */
export function EngagementTrainingData({ data }: { data: TrainingData }) {
  const shortfall = trainingDataShortfall(data);
  const count = (value: number) => Number(value).toLocaleString('vi-VN');
  return (
    <div className="space-y-3">
      <EngagementMetricStrip
        label="Dữ liệu huấn luyện"
        items={[
          { label: 'Hiệp hội', value: count(data.associations) },
          { label: 'Dòng dữ liệu', value: count(data.rows) },
          { label: 'Doanh nghiệp', value: count(data.companies) },
          { label: 'Không gia hạn', value: count(data.nonRenewals) },
        ]}
      />
      {/* The shortfall says why training is blocked; when there is none, say it is ready. */}
      {shortfall ? (
        <Alert tone="warning">{shortfall}</Alert>
      ) : (
        <StatusBadge label="Đủ dữ liệu để huấn luyện" tone="success" />
      )}
      <details className="text-caption text-fg-secondary">
        <summary className="cursor-pointer font-medium text-fg focus-visible:outline-primary">
          Dữ liệu nào được đưa vào huấn luyện?
        </summary>
        <div className="mt-2 space-y-2 leading-relaxed">
          <p>
            Đã loại {(data.excludedDemoObservations ?? 0).toLocaleString('vi-VN')} quan sát kiểm thử
            khỏi nguồn học thật. Có {(data.pendingObservations ?? 0).toLocaleString('vi-VN')} quan
            sát thật gần đây; chỉ quan sát phù hợp kỳ hội viên và có kết quả sau hạn mới được dùng.
          </p>
          <p>
            Mỗi dòng là một hội viên được ghi nhận khoảng 30 ngày trước khi hết kỳ, ghép với kết quả
            từ kỳ hội viên đã thanh toán sau khi qua hạn 30 ngày. Tên và mã doanh nghiệp đã được mã
            hóa một chiều; chỉ lấy dữ liệu của hiệp hội bật “cho phép dùng dữ liệu” trên trang Phân
            tích hội viên.
          </p>
        </div>
      </details>
    </div>
  );
}
