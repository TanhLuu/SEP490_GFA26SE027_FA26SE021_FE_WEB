# Chính sách sử dụng AI do SA quản lý

Quyết định: đặt form trong feature `aiAdmin`, tại trang thống kê SA hiện có; không thêm thư viện UI hoặc gọi trực tiếp microservice. Hợp đồng đã xác minh: `contracts/openapi/ai-usage-policy.md`. Backend giữ quyền quyết định, actor và các giới hạn. Mobile không có giao diện SA.

Form dùng component/tokens hiện tại, có tải/lỗi/thử lại, giới hạn số, thông báo chính sách, lịch sử và khôi phục. Mỗi lần thử lại cùng nội dung giữ UUID để không ghi lặp sau khi mất response. Ghi đè bị chặn bằng phiên bản. Chỉ hiển thị loại phương pháp đếm token, không đường dẫn cấu hình hoặc khóa.

Các tài liệu nền liệt kê trong AGENTS.md hiện không tồn tại ở checkout này; triển khai bám source và hợp đồng API đã kiểm tra, trong phạm vi người dùng yêu cầu.
