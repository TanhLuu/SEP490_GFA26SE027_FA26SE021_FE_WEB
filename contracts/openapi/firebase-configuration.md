# Firebase cho Mobile Android — cấu hình của SA

Gateway prefix: `/notification`. Backend xác minh SYSTEM SUPER_ADMIN ở PLATFORM qua IAM.

- `GET /api/admin/fcm-configuration`: `{configured,enabled,source,projectId,clientEmail,credentialConfigured,version,updatedAt}`. `source` là `SERVER` khi chưa lưu DB hoặc `DATABASE` khi đã lưu. Không trả private key hoặc ciphertext.
- `PUT /api/admin/fcm-configuration`: `{version,projectId,clientEmail,privateKey?,enabled}`. Version null khi tạo lần đầu; bỏ privateKey để giữ khóa hiện tại. Đổi project/email cần import khóa mới. Trả view an toàn như GET.
- `POST /api/admin/fcm-configuration/test`: `{version}` → `{connectionVerified,code}`. Kiểm tra cấu hình đã lưu bằng FCM validate_only; không gửi thông báo thật. Có timeout và giới hạn tần suất.

Web đọc file service account JSON tối đa 64 KiB: type phải là `service_account`; tự điền `project_id`, `client_email`, `private_key`. `google-services.json` là file Android và không dùng làm credential Backend. Không lưu private key vào localStorage/sessionStorage hoặc hiển thị lại. Backend chỉ dùng credential Google có kiểu cố định, không sử dụng token_uri/endpoint từ file import.

Lưu DB được mã hóa bằng Data Protection của Notification; key ring vẫn phải nằm ngoài DB/repo và được giữ bền vững. Bản ghi DB có ưu tiên cao hơn biến môi trường, kể cả khi tắt. Thay đổi có hiệu lực với các lần gửi tiếp theo, không cần restart sau mỗi lần lưu. Đổi project thu hồi đăng ký Android cũ; app phải có google-services.json cùng project và đăng ký nhận thông báo lại. Push job mới gắn project để tránh gửi nhầm sau khi đổi cấu hình.

Mã lỗi: `CONCURRENCY_CONFLICT`, `FCM_SERVICE_ACCOUNT_INVALID`, `FCM_PRIVATE_KEY_INVALID`, `FCM_PRIVATE_KEY_REQUIRED`, `FCM_CREDENTIAL_UNAVAILABLE`, `FCM_CONFIGURATION_NOT_FOUND`. Test: `FCM_CONNECTION_VERIFIED`, `FCM_AUTHENTICATION_FAILED`, `FCM_TEST_REJECTED`, `FCM_TEST_TIMEOUT`, `FCM_NOT_CONFIGURED_OR_UNAVAILABLE`.
