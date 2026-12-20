# Huấn luyện và kích hoạt phân loại hội viên — 18/11/2026

Hợp đồng được đối chiếu từ ReportingController, AdminAiController và ai-service model_administration.
Các mục phân loại trong tài liệu Insights ngày 24/10 là lịch sử; hợp đồng này mô tả luồng LR hiện hành.

- SUPER_ADMIN gọi qua Gateway: GET `/insights-audit/api/admin/insights/engagement-training-data`.
  Trả `{rows,companies,nonRenewals,associations,csv,excludedDemoObservations,pendingObservations,outcomeSource,observationDates}`.
  `companies` đếm doanh nghiệp độc lập trên toàn hệ thống. `outcomeSource=PAID_MEMBERSHIP_TERMS_V1`.
- Loại mọi flag có `demoHistory` hoặc `demoDataset`. Không xóa dữ liệu hoạt động hoặc lịch sử kiểm thử.
  Nhãn chỉ lấy từ Company-Membership: kỳ PAID không bị thay thế, đã hết hạn ít nhất 30 ngày;
  kỳ PAID tiếp nối trong 30 ngày là gia hạn, không có là không gia hạn. Không dùng việc vắng trong lần phân tích để gán nhãn.
- Dòng học là quan sát 15–45 ngày trước hạn (gần 30 nhất), chưa gia hạn tại lúc quan sát, đúng membership và kỳ thật.
  CSV thêm `observed_on,outcome_source`. Khóa doanh nghiệp được băm một chiều, giống nhau giữa các hiệp hội.
- SA quản mô hình tại `/platform-tenant/api/admin/platform/ai/engagement-models`:
  GET danh sách, POST `/train`, POST `/{id}/activate`, PUT `/{id}/threshold`.
  DELETE `/{id}` trả `{deleted:true}`: chỉ SUPER_ADMIN, xóa artifact không còn dùng.
  Trả 404 `AI_ENGAGEMENT_MODEL_NOT_FOUND` nếu đã bị xóa; 409 `AI_ENGAGEMENT_MODEL_IN_USE`
  nếu đang được chọn để phục vụ phân loại.
  Lịch sử phân tích đã lưu được giữ nguyên; không tự kích hoạt bản khác sau khi xóa.
  Train body là `{source,activate,parameters}` với `source` = SYNTHETIC hoặc OBSERVED; FE không gửi nhãn.
  Với OBSERVED, Platform tải lại tập hiện hành từ Insights bằng phiên IAM SA đã xác thực, không nhận CSV do trình duyệt gửi.
  Platform cấu hình HTTPS allowlist `EngagementTraining:InsightsBaseUrl` / `AllowedAuthority`; không chuyển hướng, không ghi token vào log.
  Parameters thêm `targetPrecision` (mặc định 0.6),
  `minimumRecall` (0.5), `maximumFlaggedShare` (0.4), mỗi giá trị 0.05–0.95.
- Chỉ huấn luyện hồi quy logistic (LR). Kiểm định chéo theo doanh nghiệp và chọn ngưỡng trên tập validation.
  Mỗi tập validation và test cần ít nhất 30 dòng, 20 doanh nghiệp và 10 mẫu cho mỗi kết quả.
  Kích hoạt đòi hỏi ít nhất 3 lượt kiểm định chéo hợp lệ, AUC trung bình và AUC validation đều trên 0,5,
  đạt các mục tiêu và kiểm tra độ ổn định. Cùng nguồn dữ liệu, AUC validation được giảm tối đa 0,05 so với bản đang dùng.
  Bản mô phỏng không thay thế bản từ dữ liệu thực. Điểm test chỉ phục vụ báo cáo.
  Các trường trong `metrics` gồm `validation`, `test`, `cross_validation`, `quality`, `baseline` và `data`.
  Trong `metrics.quality.validation`, `false_positive_rate` là tỷ lệ báo nhầm trên nhóm gia hạn.
  `precision_at_10pct` ước tính tỷ lệ cảnh báo đúng nếu 10% hội viên không gia hạn, giả định recall
  và tỷ lệ báo nhầm không đổi. Bỏ trường này nếu không có cảnh báo. `b2b_recall` đo tỷ lệ phát hiện
  khi chỉ còn kênh hoạt động B2B. Các chỉ số này dùng ngưỡng huấn luyện và có thể thiếu ở bản cũ.
  Precision phải ghi “Tỷ lệ cảnh báo đúng”, recall “Tỷ lệ phát hiện”; chỉ số test tại ngưỡng lúc huấn luyện.
- Các quyền AA, hạn mức AI phân tích, model/provider chatbot và luồng hội viên không thay đổi.
  Khi chưa có mô hình đủ điều kiện, đánh giá vẫn lưu quan sát thật với xác suất null và lý do MODEL_NOT_READY;
  không phát cảnh báo mới. Lỗi hạ tầng hoặc lỗi hợp đồng vẫn trả lỗi, không báo dự đoán thành công.

Owner API mới chỉ cho InsightsRead đúng tenant: GET `/api/internal/insights/engagement-renewal-outcomes`
với `{tenantId,since,asOf,after?,size<=200}`. Response `{items,next}`; item có
`{tenantId,companyId,membershipId,subscriptionId,startsAt,endsAt,nonRenewal}`. Đọc schema riêng của tenant;
không đọc hoặc JOIN database service khác. Phân trang keyset theo subscriptionId, fail khi nguồn không sẵn sàng.
