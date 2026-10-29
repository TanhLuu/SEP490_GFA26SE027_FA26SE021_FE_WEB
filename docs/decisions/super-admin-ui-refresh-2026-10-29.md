# Làm mới giao diện Super Admin — 29/10/2026

## 1. Khảo sát trước khi sửa

- Snapshot bắt đầu: `fa2bf2b`, nhánh `feature/capstone-completion`, working tree sạch.
- React 19, React Router, TypeScript, Tailwind 4 qua Vite. Không có `tailwind.config`; token nằm ở `src/styles/tokens.css` và `@theme` trong `global.css`.
- Inter đã được cài đặt. Không có theme provider cho SA; không bổ sung dark mode hoặc thư viện UI mới.
- Đã đọc `AGENTS.md`. Bảy tài liệu canonical được liệt kê trong đó không có trong checkout; dùng source thực tế và các hợp đồng hiện có trong `contracts/` để khảo sát, không tự tạo hợp đồng mới.
- `/admin/*` đi qua guard SYSTEM `SUPER_ADMIN`. Nhóm tài khoản, quyền, thông báo, tài chính và audit còn đi qua `GovernanceLayout` xác minh authority với IAM.

### Danh sách màn hình

| Nhóm | Route hiện có | Thành phần / nhiệm vụ |
|---|---|---|
| Tổng quan | `/admin` | `AdminHomePage`, `PendingApprovalsPanel`, `PlatformOverviewPanel` |
| Hiệp hội | `/admin/tenants`, `/:tenantId` | Danh sách, tạo mới, chi tiết, subdomain, subscription, hóa đơn, yêu cầu thay đổi |
| Doanh nghiệp | `/admin/companies`, `/:companyId`, `/admin/companies/registrations/:id` | Danh sách, hồ sơ đăng ký, hàng đợi xác minh, chi tiết và quyết định duyệt |
| Hỗ trợ | `/admin/support-requests`, `/:id` | Bộ lọc, danh sách, hội thoại, ảnh đính kèm và xử lý yêu cầu |
| Gói dịch vụ | `/admin/platform/plans`, `/:planId` | Danh sách gói, cấu hình/phiên bản, tính năng, hạn mức, modal tạo/sửa |
| Tài chính | `/admin/finance/invoices`, `/:id`, `/admin/finance/associations/:tenantId/invoices` | Tra cứu, báo cáo thu, giao dịch, các lần thanh toán, biên nhận |
| Kênh thanh toán | `/admin/finance/payment-channels` | PayOS, merchant, trạng thái nhận tiền, dialog cấu hình |
| Tài khoản | `/admin/accounts`, `/:accountId` | Tìm kiếm, phiên đăng nhập, trạng thái, quyền và bàn giao |
| Vai trò | `/admin/access/roles`, `/:roleId` | Danh sách/chi tiết vai trò và quyền; Staff riêng thuộc AA, không đưa vào SA |
| Danh mục | `/admin/industries`, `/admin/registration-document-types`, `/admin/measurement-units` | Bảng, bộ lọc, tạo/sửa và trạng thái danh mục |
| Thông báo | `/admin/notifications/email`, `/firebase`, `/templates`, `/templates/:templateId` | SMTP, Firebase, mẫu email/phiên bản và kiểm tra cấu hình |
| AI | `/admin/ai/providers`, `/:providerCode`, `/admin/ai/policy`, `/statistics`, `/statistics/:tenantId` | Nhà cung cấp, model, policy, kết nối và usage |
| Giám sát | `/admin/insights/audit`, `/admin/system-health` | Audit, lọc/xuất, sức khỏe dịch vụ và lịch sử |
| Chung | thông báo, tài khoản cá nhân, Trang chủ, đăng xuất | Giữ các URL và luồng có sẵn trong shell |

Các redirect/URL cũ được giữ nguyên; không coi một redirect là chức năng mới.

### Component dùng chung

`ApplicationShell`, `SuperAdminShell`, `SuperAdminNavigation`, `ManagementWorkspace`, `PageHeader`, `Panel`, `Button`, `ReloadButton`, `TextField`, `PasswordField`, `SelectField`, `DataTable`, `Pagination`, `StatusBadge`, `Alert`, `LoadingBlock`, `EmptyBlock`, `ErrorBlock`, `DataForm`, `FormDialog`, `ConfirmDialog`, `SectionTabs`.

### Phân định phạm vi sửa

- Được sửa: CSS chỉ áp dụng SA; class/JSX shell; JSX Dashboard và các component trình bày của Dashboard; styling hook thuần trình bày của component chung nếu cần.
- Không sửa: `src/core`, `src/app/router`, `routes.tsx`, `api`, `model`, hooks dữ liệu, authority/auth/session, schema/validation, payload, type/interface dữ liệu, điều kiện cho phép thao tác, mutation và các nhánh loading/error/success.
- `AiMetadataPages.tsx` giữ nguyên mã; giao diện AI nhận style qua SA scope.
- Không sửa component/layout Business hoặc Association Admin để phục vụ đợt này.

## 2. Quyết định thiết kế

1. Sidebar sáng, brand blue chỉ dùng làm nhấn; giữ tìm không dấu, thu gọn, menu con và focus mobile đã có.
2. Token riêng cho SA và modal SA: neutral rõ, semantic đủ tương phản, Inter 12/14/16/20/24/32, radius 12–16 và shadow nhẹ.
3. Topbar tận dụng breadcrumb/chuông thông báo thật; shortcut tìm kiếm dẫn đến ô tìm menu hiện có. Không đổi thuật toán tìm.
4. Dashboard giữ nguyên hai nguồn dữ liệu đã có. Hiển thị lại số liệu thật từ `PlatformOverviewPanel`, ưu tiên hàng đợi duyệt; shortcut đều nhau, danh mục đầy đủ được thu gọn để tránh lặp sidebar.
5. Không thêm KPI support/hóa đơn hay hoạt động gần đây: Dashboard hiện chưa tải các dữ liệu đó; thêm mới sẽ phải đổi data flow.
6. Các summary card đã được người dùng yêu cầu ẩn trên trang quản lý vẫn ẩn; chỉ Dashboard khôi phục các số liệu thật theo yêu cầu lần này.
7. Tái sử dụng loading/empty/error/success hiện tại; không thêm thành công giả hoặc đổi điều kiện render để che lỗi.

## 3. Giới hạn quan sát được

- `PendingApprovalsPanel` hiện trả `null` khi tổng đếm là 0, kể cả lúc chưa có dữ liệu. Đổi điều kiện loading/error của panel nằm ngoài đợt trình bày này, nên giữ nguyên.
- Chưa có theme provider SA, không tự tạo dark mode.
- Test UI dùng fixture cô lập, không phải chứng nhận SMTP/PayOS live hoặc CRUD trên database thật.
- Các nhãn, mô tả và URL cũ được giữ; mọi microcopy mới/đổi sẽ được ghi ở phần hoàn tất.

## 4. Kiểm tra hồi quy dự kiến

- [ ] Typecheck, ESLint source và production build.
- [ ] So sánh hash API/model/hooks/routes/auth/validation với snapshot đầu.
- [ ] So sánh callback, props xử lý và statements trước phần render của feature đã sửa.
- [ ] Sidebar: tìm không dấu, nhóm, collapse, trang hiện tại, Trang chủ.
- [ ] Desktop, laptop, tablet và mobile; không tràn ngang.
- [ ] Bàn phím: focus, Escape, drawer và dialog.
- [ ] Tạo hiệp hội: payload, validation, pending/disabled, lỗi, thử lại, thành công.
- [ ] PayOS: mở/hủy, mật khẩu một khung focus; không gọi provider thật.
- [ ] Các trang quản lý và detail: loading/empty/error và thao tác cũ còn hiện đúng.
- [ ] Auth/permission guard, chuông thông báo và logout handler giữ nguyên.

## 5. Hoàn tất

Sẽ cập nhật bằng kết quả thực thi và danh sách file sau Bước 6; không coi kế hoạch ở trên là kiểm tra đã đạt.
