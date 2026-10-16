# Hỗ trợ AA–SA

Service Platform Tenant, prefix Gateway `/platform-tenant`.
AA dùng `/api/tenants/{tenantId}/support-requests/{requestId}`, SA dùng `/api/admin/support-requests/{requestId}`.
AA chỉ đọc/ghi tenant được IAM cho phép; API SA bắt buộc SUPER_ADMIN. Không có role kỹ thuật.

- GET chi tiết: thêm `version,resolutionText,autoCloseAt,reminderSentAt,closedAt,closureReason` vào response hiện có.
- GET `/messages?page=1&pageSize=20`: `{items,page,pageSize,total}`; mới nhất trước. Item `{messageId,authorAccountId?,authorRole:AA|SA|SYSTEM,kind,body,createdAt,attachments:[{attachmentId,fileName,contentType}]}`.
- POST `/messages`: `{clientRequestId,version,body,attachmentIds?}`. Nội dung 1–8000 ký tự, tối đa 3 ảnh.
- SA POST `/start` giữ nguyên. SA POST `/request-info` và `/resolve` dùng body như gửi phản hồi. Resolve bắt buộc IN_PROGRESS và nội dung kết quả.
- AA POST `/reopen` dùng body như phản hồi, bắt buộc giải thích còn lỗi và còn trong 7 ngày sau khi giải quyết.
- AA POST `/confirm`: `{clientRequestId,version}` để xác nhận đóng yêu cầu đã giải quyết.
- SA `/close` đã bỏ. Cấp quyền hỗ trợ không còn hiển thị trong Web; API grant cũ chỉ giữ cho lịch sử/tích hợp cũ.
- POST multipart `/attachments` với field `file`: PNG/JPEG/WebP tối đa 2 MB; trả `{attachmentId,fileName,contentType}`.
- GET `/attachments/{attachmentId}/download`: tệp nhị phân sau khi kiểm tra tenant; ảnh chưa gắn phản hồi chỉ người tải lên được đọc.

Trạng thái: OPEN → IN_PROGRESS → WAITING_FOR_AA (nếu hỏi thêm) → IN_PROGRESS → RESOLVED → CLOSED.
AA phản hồi WAITING_FOR_AA tự chuyển IN_PROGRESS. RESOLVED không nhận phản hồi thường: AA phải xác nhận hoặc báo còn lỗi.
Ngày thứ 5 nhắc một lần; hết 7 ngày tự đóng với `closureReason=NO_RESPONSE`. AA xác nhận có `AA_CONFIRMED`.
AA báo còn lỗi trước hạn xóa mốc tự đóng và quay về IN_PROGRESS. Mỗi lần giải quyết mới bắt đầu lại chu kỳ 7 ngày.
Lịch sử và thông báo được lưu transaction cùng thay đổi trạng thái. Notification nhận outbox bền vững, không sao chép nội dung nhạy cảm.
Gửi lại cùng clientRequestId và nội dung không tạo phản hồi/thông báo trùng; đổi nội dung cùng mã hoặc version cũ trả 409.
Ảnh tải lên nhưng không gửi được dọn sau một ngày. Dữ liệu cũ RESOLVED không có kết quả sẽ cần SA xử lý lại, không tự tuyên bố đã khắc phục.
