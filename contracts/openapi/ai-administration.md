# Quản trị AI của SA

Phân loại hội viên LR/RF: [Hợp đồng huấn luyện và kích hoạt hiện hành](engagement-training.md).

Nguồn chuẩn: [Chính sách và lượt sử dụng](../api/ai-usage-policy.md).

SA quản lý nhà cung cấp tự host (tên, baseUrl, isEnabled), mô hình (provider, tên model thực tế, CHAT/EMBEDDING, contextWindow, maxOutputTokens, trạng thái), kiểm tra kết nối, chính sách dùng AI và thống kê theo hiệp hội.

Các route dưới `/platform-tenant/api/admin/platform/ai`: `providers`, `models`, `providers/{code}/available-models`, `providers/{code}/test`, `models/{code}/test`, `usage-policy`, `statistics`, `tenants/{tenantId}/usage`. Các thao tác chỉ cho SUPER_ADMIN, quyền lấy từ phiên IAM hiện thời.

Statistics trả `{models:[{providerCode,modelCode,displayName,requests,succeeded,failed}]}`. Usage theo hiệp hội gồm `{tenantId,periodStart,periodEnd,analysesUsed,analysesLimit,analysesRemaining,succeeded,failed,chatQuestionsUsed}`. Các trường thời gian là UTC; chu kỳ tháng theo Việt Nam.

Hết lượt AI giải thích và lỗi tải model được hiển thị bằng mã có trong hợp đồng; không thay bằng số liệu thành công giả.
