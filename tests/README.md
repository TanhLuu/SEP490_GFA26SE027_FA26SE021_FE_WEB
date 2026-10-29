# Bộ test frontend Web mới — 29/10/2026

Chạy từ thư mục repo:

```powershell
npm ci
npm test
npm run test:types
npm run lint
npm run build
```

Vitest + React Testing Library chạy component thật trong jsdom; API, phiên đăng nhập và mã QR ảnh được thay bằng fixture ở ranh giới phụ thuộc. Các file `.test.ts` kiểm tra logic của frontend; `.test.tsx` kiểm tra component/form và thao tác DOM. Không gọi DB, PayOS, AI model hoặc gửi thông báo thật.

Mỗi testcase có ID `WEB-...` và loại N (hợp lệ), A (bất thường), B (biên). Không áp tỷ lệ hoặc số ca cố định cho mỗi function. Một test có thể kiểm tra nhiều giá trị trong cùng một quy tắc; số testcase là số lệnh `test` do runner thực thi.

Phạm vi: đăng nhập/MFA; ánh xạ quyền SA/AA/custom staff; hồ sơ doanh nghiệp; gói hội viên; hỗ trợ và ảnh; danh thiếp, điều kiện giao thương; khảo sát/biểu quyết; phí sự kiện; checkout và thử lại; điều hướng thông báo; trợ lý AI; kỳ báo cáo; xác nhận và xử lý lỗi dùng chung.

Đây là kiểm tra tự động có chọn lọc ở frontend, không phải chứng nhận phủ hết 173 function. Không thay thế E2E với BE thật, kiểm tra quyền ở server hoặc kiểm tra bố cục bằng trình duyệt thật. Không dùng snapshot để thay cho kiểm tra hành vi. Không có test cho SavedPost hoặc BusinessPostPolicy đã bỏ.

Kết quả chạy và danh mục đối chiếu function: `E:/Project/SEP490/outputs/web-mobile-tests-20261029`.
