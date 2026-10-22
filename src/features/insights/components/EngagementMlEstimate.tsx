import type { EngagementRiskProjection } from '../model/contracts';

export function EngagementMlEstimate({
  item,
}: {
  item: Pick<EngagementRiskProjection, 'riskProbability' | 'mlModelVersion' | 'mlStatus'>;
}) {
  // New artifacts encode their target in the version namespace; existing rows
  // keep the previous activity label instead of being relabelled as renewal risk.
  const renewal = item.mlModelVersion?.startsWith('engagement-ml-renewal-') ?? false;
  const valid =
    (item.mlStatus === 'PREDICTED' || item.mlStatus === 'DEMO_PREDICTED') &&
    typeof item.riskProbability === 'number' &&
    Number.isFinite(item.riskProbability) &&
    item.riskProbability >= 0 &&
    item.riskProbability <= 1 &&
    Boolean(item.mlModelVersion?.trim());
  const fallback =
    item.mlStatus === 'INSUFFICIENT_DATA'
      ? 'Chưa đủ dữ liệu để dự đoán bằng ML.'
      : item.mlStatus === 'MODEL_UNAVAILABLE'
        ? 'Mô hình ML chưa sẵn sàng; đang dùng điểm hoạt động theo quy tắc.'
        : 'Chưa có dự đoán ML; đang dùng điểm hoạt động theo quy tắc.';
  return (
    <div
      className="mt-3 rounded-md border border-border bg-page p-3 text-body text-fg-secondary"
      aria-label={renewal ? 'Dự đoán gia hạn bằng ML' : 'Dự đoán hoạt động bằng ML'}
    >
      {valid ? (
        <>
          <p className="font-medium text-fg">
            {item.mlStatus === 'DEMO_PREDICTED' ? 'Mô phỏng ML' : 'Ước tính ML'}:{' '}
            {(Number(item.riskProbability) * 100).toLocaleString('vi-VN', {
              maximumFractionDigits: 1,
            })}
            %
          </p>
          <p>
            {renewal
              ? 'Khả năng chưa thanh toán kỳ hội viên nối tiếp đúng hạn. Chỉ đánh giá kỳ sắp hết trong 30 ngày và chưa gia hạn. Đây là ước tính, không phải kết luận doanh nghiệp rời hiệp hội.'
              : 'Khả năng không tham gia hoạt động cộng đồng hoặc giao thương trong 30 ngày tiếp theo khi có cơ hội tham gia. Đây không phải xác suất rời hiệp hội.'}
          </p>
          <p className="mt-1 text-caption">Phiên bản: {item.mlModelVersion}</p>
          {item.mlStatus === 'DEMO_PREDICTED' ? (
            <p className="mt-1 text-caption">
              Mô hình học từ dữ liệu mô phỏng, chỉ dùng trình diễn; chưa được kiểm chứng trên dữ
              liệu thực tế.
            </p>
          ) : null}
        </>
      ) : (
        <p>{fallback}</p>
      )}
    </div>
  );
}
