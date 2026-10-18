# Hợp đồng thanh toán Web

Các đường dẫn đi qua Gateway. Backend quyết định người trả, người nhận, giá và trạng thái.

- GET `/billing-payment/api/billing/invoices/{invoiceId}/checkout-summary`: tóm tắt khoản thanh toán, áp cùng quyền đọc như phiên thanh toán (đúng Company của người trả, AA đúng tenant hoặc SA). Trả trực tiếp `{invoiceId,status,totalAmount,paidAmount,remainingAmount,dueAt,discountAmount,discountDescription}`. Không tạo phiên PayOS, không trả credential hay lịch sử quản trị. `remainingAmount=0` khi VOID. Business không gọi API chi tiết hóa đơn dành cho quản trị.
- Business hủy khoản mua chỉ cần xác nhận; Backend tự sinh lý do để giữ lịch sử. Sau thành công, xóa tham chiếu phiên local và hiển thị catalog gói; không lấy lại đơn VOID/PAID làm khoản đang chờ. Bản ghi tài chính vẫn được giữ.

- H1: POST /billing-payment/api/billing/invoices/{invoiceId}/payment-intents nhận clientRequestId, returnOrigin, returnPath. returnPath là đường dẫn /business/ hoặc /association/, tối đa 300 ký tự; lỗi INVALID_RETURN_PATH.
- H2: GET /billing-payment/api/billing/payment-intents/{id} trả invoice.sourceType, sourceId, tenantId. Web vẫn refresh và đọc trạng thái, không xác nhận trả tiền từ URL.
- H3: POST /company-membership/api/companies/{companyId}/memberships/{membershipId}/leave nhận version và cancelPendingPurchase tùy chọn, không nhận reason. MEMBERSHIP_PAYMENT_IN_PROGRESS mở xác nhận thứ hai; PACKAGE_PAYMENT_ALREADY_COLLECTED không cho rời.
- H4: POST /company-membership/api/association/tenants/{tenantId}/memberships/{membershipId}/package-subscriptions/{subscriptionId}/cancel không yêu cầu reason, Backend tự ghi lý do.
- H5: PACKAGE_PRICE_OUT_OF_RANGE và PROMOTION_PRICE_OUT_OF_RANGE là lỗi HTTP 400; giá thanh toán nguyên từ 1.000 đến 50.000.000 đồng.
- Platform: PLAN_PRICE_OUT_OF_RANGE là HTTP 400 khi SA cấu hình giá.
- Hủy gói đầu: POST /platform-tenant/api/association-registrations/{registrationId}/initial-billing/cancel, body {subscriptionId}, trả 204. Quyền được xác minh theo chủ hồ sơ được cấp; không cần suy ra quyền AA từ UI.

PaymentAttemptStore lưu mã yêu cầu và mã giao dịch, không lưu credential hoặc URL PayOS. Thử lại dùng cùng mã yêu cầu. Giao dịch thất bại/hủy/hết hạn có tiền tại provider phải giữ để đối soát.

Web hỗ trợ H1–H5 theo hợp đồng bàn giao của Claude; phần Billing/Company/Mobile do Claude triển khai song song.

## Đồng bộ PayOS

Áp dụng cả MEMBERSHIP_FEE, PLATFORM_SUBSCRIPTION và EVENT_FEE. Xem [hợp đồng đồng bộ](payos-synchronization.md) để biết các trường đối chiếu, cập nhật nguồn, hạn thanh toán và cơ chế giữ tiền chờ kiểm tra. Web không suy ra kết quả tài chính từ URL quay về.
