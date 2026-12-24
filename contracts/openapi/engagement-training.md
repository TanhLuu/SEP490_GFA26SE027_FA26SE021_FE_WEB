# Phân loại hội viên — 24/12/2026

Thay hợp đồng ngày 18/11/2026. Không còn API huấn luyện, kích hoạt, xóa mô hình, chia sẻ dữ liệu hay ngưỡng riêng của hiệp hội.

- Mô hình đang dùng (chỉ đọc, SUPER_ADMIN): GET `/platform-tenant/api/admin/platform/ai/engagement-model`
  trả `{modelVersion,source,synthetic,trainedAt,threshold,thresholdCurve,metrics,parameters,trainingRows,positiveRows}`.
  `threshold` là mức đề xuất. `source=SYNTHETIC` phải kèm cảnh báo chỉ số đo trên dữ liệu mô phỏng.
- Lịch và ngưỡng chung (SUPER_ADMIN): GET/PUT `/insights-audit/api/admin/insights/engagement-schedule`.
  PUT nhận `{enabled,intervalHours,runAtHour,threshold,version}`; `threshold` 0,05–0,95 hoặc null = dùng mức đề xuất;
  409 `SCHEDULE_VERSION_CONFLICT` khi có người khác vừa sửa. Áp dụng từ lần phân loại tiếp theo.
- Precision ghi “Cảnh báo đúng”, recall ghi “Phát hiện”. `metrics.test` đo tại mức đề xuất;
  `thresholdCurve` đo trên nhóm dữ liệu dùng để chọn ngưỡng nên có thể lệch vài phần trăm.
- Khi ai-service không có mô hình dùng được, đánh giá vẫn lưu quan sát thật với xác suất null và lý do MODEL_NOT_READY;
  không phát cảnh báo mới. Lỗi hạ tầng hoặc lỗi hợp đồng vẫn trả lỗi, không báo dự đoán thành công.
