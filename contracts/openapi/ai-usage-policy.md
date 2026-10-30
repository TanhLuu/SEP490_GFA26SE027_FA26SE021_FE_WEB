# Chính sách sử dụng AI

Hợp đồng hiện hành: [AI theo lượt và chính sách SA](../api/ai-usage-policy.md).

Chat hội viên dùng `AI_ACCESS`; AI giải thích cho AA dùng `ADVANCED_ANALYTICS`; matching dùng `B2B_NETWORKING`, không có hạn mức tổng lượt tháng nhưng có tần suất và concurrency. Chu kỳ nghiệp vụ theo Việt Nam UTC+7; API dùng thời điểm UTC.

SA gọi GET/PUT `/platform-tenant/api/admin/platform/ai/usage-policy`. Các trường cấu hình, quy tắc phiên bản, cache và mã lỗi được duy trì ở hợp đồng trên để tránh bản sao cũ mô tả quota token đã bỏ.
