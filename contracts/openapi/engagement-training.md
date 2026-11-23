# Huấn luyện và kích hoạt phân loại hội viên — 18/11/2026

Hợp đồng được đối chiếu từ ReportingController, AdminAiController và ai-service model_administration.
Các mục phân loại trong tài liệu Insights ngày 24/10 là lịch sử; hợp đồng này mô tả luồng LR/RF hiện hành.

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
- SA được kích hoạt mọi bản có artifact hợp lệ, gồm SYNTHETIC, OBSERVED và bản cũ.
  Không chặn theo nguồn, kết quả kiểm định hoặc chất lượng; response không còn `activationAllowed`/`activationReasons`.
  `isActive` phản ánh đúng bản đang được chọn. Tham số `activate` được áp dụng cho mọi nguồn khi huấn luyện.
  Bản cũ có nguồn OBSERVED hiển thị “Dữ liệu hiệp hội (bản cũ)”, không đổi nhãn thành dữ liệu kỳ mới đã đối chiếu.
- Chọn LR/RF bằng validation AUC; chọn ngưỡng 5–95% theo mục tiêu precision/recall và tỷ lệ cảnh báo.
  Tập OBSERVED giữ nhóm doanh nghiệp riêng biệt và học từ quan sát cũ, validation/test từ thời gian mới hơn.
  Test không tham gia chọn thuật toán/ngưỡng. Chỉ số đối chứng được lưu để tham khảo, không chặn kích hoạt.
- Metrics thêm `baseline`, `quality`, `data`; vẫn có LR/RF validation/test. Mỗi block con là các giá trị số.
  Precision phải ghi “Tỷ lệ cảnh báo đúng”, recall “Tỷ lệ phát hiện”; chỉ số test tại ngưỡng lúc huấn luyện.
- Các quyền AA, hạn mức AI phân tích, model/provider chatbot và luồng hội viên không thay đổi.
  Khi chưa có mô hình đủ điều kiện, đánh giá vẫn lưu quan sát thật với xác suất null và lý do MODEL_NOT_READY;
  không phát cảnh báo mới. Lỗi hạ tầng hoặc lỗi hợp đồng vẫn trả lỗi, không báo dự đoán thành công.

Owner API mới chỉ cho InsightsRead đúng tenant: GET `/api/internal/insights/engagement-renewal-outcomes`
với `{tenantId,since,asOf,after?,size<=200}`. Response `{items,next}`; item có
`{tenantId,companyId,membershipId,subscriptionId,startsAt,endsAt,nonRenewal}`. Đọc schema riêng của tenant;
không đọc hoặc JOIN database service khác. Phân trang keyset theo subscriptionId, fail khi nguồn không sẵn sàng.
