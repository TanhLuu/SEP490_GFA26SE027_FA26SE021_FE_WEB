# Phân loại hội viên — 26/12/2026

Thay hợp đồng ngày 24/12/2026. Không còn API huấn luyện, kích hoạt, xóa mô hình, chia sẻ dữ liệu; không còn chỉnh ngưỡng gắn cờ.

- Mô hình đang dùng (chỉ đọc, SUPER_ADMIN): GET `/platform-tenant/api/admin/platform/ai/engagement-model`
  trả `{modelVersion,source,synthetic,trainedAt,threshold,metrics,parameters,trainingRows,positiveRows}`.
  `threshold` là ngưỡng gắn cờ do huấn luyện chọn, dùng chung cho mọi hiệp hội. `source=SYNTHETIC` phải kèm cảnh báo chỉ số đo trên dữ liệu mô phỏng.
- Lịch chung (SUPER_ADMIN): GET/PUT `/insights-audit/api/admin/insights/engagement-schedule`.
  PUT nhận `{enabled,intervalHours,runAtHour,version}`; 409 `SCHEDULE_VERSION_CONFLICT` khi có người khác vừa sửa.
- Precision ghi “Cảnh báo đúng”, recall ghi “Phát hiện”. `metrics.test` đo tại ngưỡng gắn cờ.
- Khi ai-service không có mô hình dùng được, đánh giá vẫn lưu quan sát thật với xác suất null và lý do MODEL_NOT_READY;
  không phát cảnh báo mới. Lỗi hạ tầng hoặc lỗi hợp đồng vẫn trả lỗi, không báo dự đoán thành công.
