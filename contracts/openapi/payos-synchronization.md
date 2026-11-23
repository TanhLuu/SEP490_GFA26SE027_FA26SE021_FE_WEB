# Đồng bộ thanh toán PayOS

Query/cancel/create PayOS không giữ transaction/khóa invoice trong lúc chờ HTTP. Billing đọc lại
invoice và các attempt dưới khóa trước khi ghi, không VOID đè PAID hoặc bỏ qua checkout mới.
Timeout vẫn là chưa rõ kết quả; retry dùng request/order cũ. Không đổi enum/payload hoặc dùng URL
quay về làm bằng chứng thanh toán. Không có migration cho thay đổi ranh giới transaction này.

Billing áp dụng chung cho MEMBERSHIP_FEE, EVENT_FEE và PLATFORM_SUBSCRIPTION. Refresh và webhook xác minh lại bằng API PayOS, đúng merchant đã tạo phiên. Worker kiểm tra phiên chưa hoàn tất theo batch (mặc định 30 giây, cấu hình Payments:Synchronization). Hủy/hết hạn chưa thu tiền đóng hóa đơn VOID và phát trạng thái sang service nguồn. Có tiền, trạng thái chưa rõ hoặc phiên khác còn mở thì giữ để đối soát.

PaymentIntentView thêm expiresAt, providerSyncedAt, providerDetails. providerDetails là dữ liệu chọn lọc từ response đã xác minh: paymentLinkId, description, createdAt, cancelledAt, cancellationReason, amountRemaining, transactions[{reference,amount,occurredAt}]. Các mốc provider lưu UTC; Web hiển thị giờ Việt Nam. Thời gian tạo link khác thời gian lập hóa đơn; paidAt là thời điểm chuyển tiền cuối cùng làm đủ đơn, verifiedAt là lúc Backend xác minh.

InvoicePaymentView và checkout-summary thêm invoiceNumber, issuedAt, dueAt (dueAt đã có ở summary). Mã hóa đơn đầy đủ được gửi trong items[0].name khi tạo link mới. providerReference là orderCode số của PayOS, một mã cho một lần thanh toán, được hiển thị cạnh mã hóa đơn. Không đổi mã của hóa đơn hay link cũ.

POST /platform-tenant/api/tenants/{tenantId}/subscriptions/{subscriptionId}/reconcile (không body): xác minh hóa đơn từ Billing và đóng kỳ chưa trả khi invoice VOID. Yêu cầu cùng quyền SubscriptionManage của tenant. Không chấp nhận trạng thái client. Gói đầu dùng initial-billing/payment-intents/{id}/refresh với quyền chủ hồ sơ; thao tác này cũng đồng bộ kỳ mua và cho chọn gói lại.

GET invoices/{id}/payment-attempts thêm expiresAt, providerSyncedAt, providerDetails. SA/AA xem cùng bản ghi Billing, không có khóa merchant hay response thô. Chi tiết PayOS cũ chưa từng lấy được trả null, không tự dựng thời gian.
