# Company — đơn giản hóa 10/11/2026

Gateway prefix: /company-membership. Quyền actor và kiểm tra phiên bản giữ nguyên.

- Đăng ký: SA duyệt/yêu cầu bổ sung trực tiếp từ SUBMITTED; applicant sửa/gửi lại chỉ ở NEED_MORE_INFO. UNDER_REVIEW chỉ đọc trong lịch sử, bỏ REJECTED.
- Yêu cầu thay đổi thông tin doanh nghiệp: chỉ submit/cancel; hủy rồi tạo yêu cầu mới nếu cần. Không đổi yêu cầu thay đổi hiệp hội của platform-tenant.
- Chính sách AI: GET/PUT, muốn quay về mặc định thì lưu nội dung mặc định.
- Đếm xác minh: client đếm theo status của danh sách trang đã tải, không phải tổng toàn hệ thống. Dashboard không còn badge doanh nghiệp.
- Kỳ gói hội viên trả trước tự bắt đầu theo lịch; không có thao tác kích hoạt ngay. Đổi gói và gói nền tảng platform-tenant giữ nguyên.

## Trạng thái doanh nghiệp

Company chỉ có `PENDING_VERIFICATION` (chờ duyệt), `ACTIVE` (hoạt động) và `SUSPENDED` (đình chỉ).
SA duyệt hồ sơ để chuyển sang ACTIVE; `POST /api/admin/companies/{id}/suspend` và `/restore`
chuyển ACTIVE ↔ SUSPENDED, vẫn yêu cầu lý do và version. Khóa tài khoản IAM và trạng thái hội viên độc lập.
Danh sách doanh nghiệp đã duyệt chỉ lọc ACTIVE/SUSPENDED; trạng thái cũ `DEACTIVATED` và giá trị số 3 trả 400.
Snapshot B2B và các client kiểm tra hoạt động không chấp nhận trạng thái doanh nghiệp đã bỏ.

Migration `RemoveDeactivatedCompanyStatus` thu hẹp `CK_Company_status` trên `public.Company`;
Company là dữ liệu dùng chung, không có bản riêng trong schema hiệp hội. Migration không chuyển trạng thái,
không xóa hồ sơ hay lịch sử. Nếu DB còn bản ghi DEACTIVATED, nâng cấp thất bại và rollback để xử lý rõ ràng
trước khi thử lại; không tự coi doanh nghiệp đó là ACTIVE. Down chỉ mở lại constraint cũ.
