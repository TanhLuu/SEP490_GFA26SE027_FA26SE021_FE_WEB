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
| Tổng quan | `/admin` | `AdminHomePage`, `SystemStatusPanel`, `PendingApprovalsPanel` |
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
| Giám sát | `/admin/insights/audit` | Audit, lọc/xuất; tình trạng dịch vụ nằm trên Tổng quan |
| Chung | thông báo, tài khoản cá nhân, Trang chủ, đăng xuất | Giữ các URL và luồng có sẵn trong shell |

Các redirect/URL cũ được giữ nguyên; không coi một redirect là chức năng mới.

### Component dùng chung

`ApplicationShell`, `SuperAdminShell`, `SuperAdminNavigation`, `ManagementWorkspace`, `PageHeader`, `Panel`, `Button`, `ReloadButton`, `TextField`, `PasswordField`, `SelectField`, `DataTable`, `Pagination`, `StatusBadge`, `Alert`, `LoadingBlock`, `EmptyBlock`, `ErrorBlock`, `DataForm`, `FormDialog`, `ConfirmDialog`, `SectionTabs`.

### Phân định phạm vi sửa

- Được sửa: CSS chỉ áp dụng SA; class/JSX shell; JSX Dashboard và các component trình bày của Dashboard; styling hook thuần trình bày của component chung nếu cần.
- Không sửa: `src/core`, `src/app/router`, `routes.tsx`, `api`, `model`, hooks dữ liệu, authority/auth/session, schema/validation, payload, type/interface dữ liệu, điều kiện cho phép thao tác, mutation và các nhánh loading/error/success.
- `AiMetadataPages.tsx` giữ nguyên mã; giao diện AI nhận style qua SA scope.
- Không sửa component/layout Business hoặc Association Admin để phục vụ đợt này.

## 2. Quyết định triển khai cuối cùng

Theo ảnh FINEbank.IO và yêu cầu Minimal Dashboard mới nhất của người dùng:

1. Sidebar near-black `#1C1C1E`, rộng 264px, thu gọn còn 72px. Logo trắng, bỏ hiển thị khối nhận diện phụ; nhãn nhóm 11px in hoa, submenu thụt 16px và chấm nhỏ. Giữ các link, quyền, matching route, toggle và tooltip cũ.
2. Topbar trắng 64px, breadcrumb, chuông, tìm chức năng và avatar. Đưa **chính input cũ** lên topbar bằng React portal; normalization, lọc menu, reset, route matching và state cũ không đổi. Mobile giữ input trong drawer. Ctrl/Cmd+K đưa focus vào input, mở rail/drawer khi cần.
3. `--color-accent: #2A9D8F` nằm trong `super-admin-system.css`. Chỉ cần đổi giá trị một dòng để đổi accent; hover, pressed và nền nhạt dẫn xuất từ đó. Nút/active có chữ trắng dùng sắc teal đậm hơn để đạt AA. `#2A9D8F` + trắng chỉ đạt 3.32:1; hover mẫu `#238579` + trắng đạt 4.47:1.
4. Nền trang `#F4F5F6`, card trắng, viền `#ECEDEF`, shadow duy nhất 0 1px 3px / 4%. Inter 12/14/16/24/28, weight 400/500/600; radius card 12px, button 8px, input 10px, pill 999px. Chữ xám dùng sắc đậm hơn rất nhẹ khi cần tương phản trên nền trang; không dùng `#9CA3AF` cho chữ mang thông tin.
5. Dashboard dùng lưới 12 cột, gap 24px. “Cần xử lý” chỉ có **hai nguồn sẵn có**: hồ sơ doanh nghiệp chờ duyệt và yêu cầu thay đổi hiệp hội. Không thêm count support/hóa đơn hoặc hoạt động gần đây vì trang chưa tải các dữ liệu đó.
6. Sáu ô truy cập nhanh bằng nhau, 3/2/1 cột: Quản lý hiệp hội, Xem doanh nghiệp, Yêu cầu hỗ trợ, Tài khoản, Quản trị AI, Nhật ký hoạt động. “Mở” là phần trình bày của link thật; cả ô chỉ có một link, không lồng button vào link.
7. Bỏ hero, nhãn “Không gian quản trị”, nhóm link Dashboard lặp sidebar. Năm chỉ số hiệp hội thật giữ trong disclosure “Tình hình hiệp hội”; loader/API/điều kiện error và zero của component giữ nguyên. Các summary strip trên trang quản lý vẫn ẩn theo yêu cầu trước.
8. Các trang SA nhận cùng typography, header trung tính, status pill, table sticky header, hover nhẹ, filter/select, form một cột, focus một khung, footer form sticky và modal không vượt viewport. Giữ callback, field, validation, busy, disabled và handler focus trap hiện có.
9. Search/filter/pagination dữ liệu không đổi. Kiểm tra bảng đã xác nhận tìm Hiệp hội vẫn chỉ lọc trang hiện tại; đổi status vẫn gọi API và đưa về trang 1.
10. Menu avatar dùng tên từ `useAuth`, tái sử dụng `SidebarFooter` cùng handler logout cũ; không tạo flow logout mới. Chấm thông báo chỉ thay trình bày, accessible name vẫn đọc số chưa đọc.

## 3. Giới hạn quan sát được

- `PendingApprovalsPanel` hiện trả `null` khi tổng đếm là 0, kể cả lúc chưa có dữ liệu. Đổi điều kiện loading/error của panel nằm ngoài đợt trình bày này, nên giữ nguyên.
- Chưa có theme provider SA, không tự tạo dark mode.
- Test UI dùng fixture cô lập, không phải chứng nhận SMTP/PayOS live hoặc CRUD trên database thật.
- Không thay backend để thêm metrics, history, workflow hoặc dữ liệu còn thiếu.
- Browser checks dùng Chrome với API fixture cô lập. Các detail không có bản ghi fixture được kiểm tra ở trạng thái lỗi hiện có, không coi đó là kiểm thử CRUD live.
- Không tuyên bố toàn bộ WCAG đã được chứng nhận. Các cặp màu chính, focus, keyboard, modal và drawer đã được kiểm tra; chưa thử screen reader thật.

## 4. Kết quả kiểm tra

- [x] `npm run typecheck` và `npx eslint src --max-warnings 0`: đạt.
- [x] `npm run build`: đạt. Vite vẫn cảnh báo chunk >500 kB; không thêm dependency hoặc đổi bundling.
- [x] Guard đối chiếu 505 file trước sửa: 499 file hiện có không đổi, 6 file hiện có thay đổi đúng phạm vi trình bày; thêm một stylesheet SA.
- [x] 175 file thuộc core/API/model/hooks/routes/auth/validation và `AiMetadataPages.tsx` không đổi. Statement nghiệp vụ trước render, interface cũ và 38 props tương tác cũ được giữ. Toàn bộ statement tìm kiếm/state navigation cũ giữ nguyên thứ tự.
- [x] Sidebar: tìm không dấu, no-result/reset, submenu không tự điều hướng, active route/alias AI, tooltip khi collapse, cuộn menu trên laptop.
- [x] Desktop 1440px, laptop 1280px, tablet 768px, mobile 390px; Dashboard 3/2/1 cột, không tràn ngang.
- [x] 11 trang chính × 3 kích thước; 16 root/detail bổ sung × desktop/mobile. Có kiểm tra tiêu đề 24px/weight 500, không còn gradient. Đây là kiểm tra DOM/layout và state hiện có, không phải toàn bộ hành trình nghiệp vụ từng module.
- [x] Bảng 20 tên dài: sticky header 12px in hoa, tìm local không sinh API, empty/no-results/reset, request trang 2, status reset trang 1, error/retry; giữ action/ngày trong bảng dễ đọc.
- [x] Keyboard: Ctrl/Cmd+K, Enter, focus visible, native disclosure/popover, drawer trap, Escape, return focus, đóng drawer khi chọn link/đổi sang desktop.
- [x] Tạo Hiệp hội: required validation, pending spinner/label không chồng/cắt, footprint ổn định, disabled/aria-busy, không request lặp, lỗi giữ input, retry và success tắt loading. Không đổi `CreateTenantModal`, `DataForm`, `Button` hoặc `Spinner`.
- [x] PayOS: mở/hủy, password focus một khung, responsive; không gọi PayOS thật.
- [x] Subdomain: PUT/payload cũ, pending/disabled/no duplicate, lỗi giữ draft. Confirmation: pending không đóng/Escape, không submit lặp; error thoát busy đúng.
- [x] Chuông với fixture 5 chưa đọc: chấm 7px, accessible name còn số lượng. Logout từ avatar gọi đúng POST cũ một lần và xóa session fixture.
- [x] Tương phản chữ thực tế: active sidebar/outline action 4.85:1; nhãn nhóm 6.09:1; mô tả nền trang 4.69:1.
- [x] Harness ngoài SA giữ nguyên text reload/summary. Shared navigation/footer/logout cũ không đổi; UI mới chỉ bật trong SA. Không sửa BE hoặc layout Business/AA.

Script, ảnh và log chạy thực tế nằm trong `.local/sa-refresh-20261029` và `.local/ui-review` (được Git ignore, không là test dependency của sản phẩm). Checkout hiện không có Vitest/test suite từ các tab IDE cũ; không tự thêm framework để mô phỏng “test passed”.

## 5. File và phạm vi thay đổi

| File | Nội dung |
|---|---|
| `src/styles/super-admin-system.css` | Token, shell, Dashboard, component, bảng, form và dialog chỉ trong SA |
| `src/styles/global.css` | Import stylesheet SA sau style cũ; định dạng bằng tooling hiện có |
| `src/layouts/ApplicationShell.tsx` | Slot topbar SA, shortcut focus và account popover; giữ default shell của vai trò khác |
| `src/layouts/SuperAdminLayout/SuperAdminNavigation.tsx` | Portal di chuyển input tìm kiếm, hint Ctrl K; giữ state/handlers/thuật toán cũ |
| `src/features/platform/pages/AdminHomePage.tsx` | Bố cục tối giản, six shortcuts từ đích có sẵn, disclosure overview |
| `src/features/platform/components/PendingApprovalsPanel.tsx` | Trình bày count thành tile, tiêu đề “Cần xử lý”, CTA outline; không đổi count/condition |
| `src/features/platform/components/PlatformOverviewPanel.tsx` | Marker riêng Dashboard, đơn vị hiệp hội; không đổi hook/API/mapping/URL |
| Tài liệu này | Inventory, quyết định, giới hạn và kết quả thực thi |

**Business logic/API/permission/validation/route/payload/type dữ liệu bị thay đổi: 0.** Không commit/push BE, không chạy migration hay thay database trong task UI này.

## 6. Microcopy thay đổi theo yêu cầu tối giản

- “Việc cần bạn duyệt” → “Cần xử lý”.
- Mô tả chào mừng dài → “Theo dõi vận hành và truy cập nhanh chức năng.”
- Bỏ nhãn “Không gian quản trị”, khối phụ dưới logo và danh mục Dashboard trùng sidebar; không bỏ route hoặc thao tác nghiệp vụ.
- Thêm “Truy cập nhanh”, “Mở”, hint “Ctrl K” và phạm vi “Toàn nền tảng · dữ liệu từ lần tải gần nhất.”
- Giữ nhãn submit/cancel/action, field, trạng thái và lỗi hiện có. Mô tả shortcut hiển thị một dòng, vẫn có toàn văn trong link và `title`.

## 7. Người dùng cần kiểm tra với dữ liệu thật

- Đăng nhập SA, xem giao diện teal với danh sách/detail có nội dung dài; chọn lọc và phân trang theo dữ liệu thật. Không thêm công tắc đổi theme.
- Các luồng company/role/billing/AI/notification giữ logic gốc nhưng chưa chạy mutation live để xác nhận nghiệp vụ từ đầu đến cuối.
- Kiểm tra đọc màn hình trên thiết bị sử dụng thực tế. Native popover yêu cầu trình duyệt hiện đại; Chrome đã được thử.
- Chứng nhận SMTP, nhận webhook PayOS, trạng thái infrastructure và dark mode nằm ngoài task này.

## 8. Cập nhật 30/10/2026: gộp tình trạng hệ thống vào Tổng quan

- Trang `/admin/system-health` bỏ khỏi menu; route cũ chuyển hướng về `/admin`. Mục “Tình trạng hệ thống” (`SystemStatusPanel`) ở đầu Tổng quan: trạng thái chung, 3 chỉ số, ô từng service, tự cập nhật 15 giây.
- Bỏ biểu đồ lịch sử P95/5xx cùng API `GET /api/admin/platform/system-health/history`; ngưỡng P95/5xx trả kèm `GET /api/admin/platform/system-health`.
- Bỏ disclosure “Tình hình hiệp hội” (`PlatformOverviewPanel`) cùng API `GET /api/admin/platform/overview` và Function FN-019-01. Các mục phía trên mô tả trạng thái ngày 29/10.
