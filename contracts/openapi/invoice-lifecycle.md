# Hóa đơn và phiên thanh toán

Payment status reports `remainingAmount: 0` for a VOID invoice. Its original total and paidAmount
remain historical financial values. A voided invoice cannot be resumed; select a new package purchase.

Cancelling an unpaid future Platform term through the existing subscription cancel API now waits
for Billing to close provider links and confirm invoice VOID before the term becomes CANCELLED.
A failure keeps the term pending and returns a conflict/unavailable response; retry is safe.
Cancelling a checkout alone still leaves its invoice payable. Scheduling an ACTIVE term to end
does not void its paid invoice. No frontend request shape changed.

Source purchase validation rejects an effective PayOS amount outside whole VND 1,000..50,000,000
before creating a pending purchase/invoice request. Membership purchase returns 422
`PACKAGE_PAYMENT_AMOUNT_UNSUPPORTED`, including a promotion leaving too small or fractional a balance.
Catalog decimal precision remains unchanged; no free-plan activation is inferred.

Payment launch accepts `{clientRequestId, returnOrigin?}`. Billing validates `returnOrigin` against
its configured Web origins and tenant base domains; only the origin changes, never the callback path.
Repeated launches return the same open intent and its `payUrl`, including a different client request
for the same invoice. Clients retain the returned intent's `clientRequestId`. Existing links can be
recovered without creating another provider order. Ambiguous provider errors preserve the attempt.
`PaymentIntentView` additionally exposes `providerStatus` and `providerAmountPaid` (nullable).
These provider observations do not replace the verified invoice ledger. A terminal attempt with
collected funds blocks a new checkout pending reconciliation. CANCELLED/EXPIRED do not void the invoice.

- `DRAFT`: bản nháp, chưa nhận thanh toán.
- `ISSUED`: đã phát hành, chờ thanh toán.
- `PARTIALLY_PAID`: Billing đã xác minh một phần số tiền; chưa kích hoạt quyền lợi.
- `PAID`: Billing đã xác minh đủ tiền; service nghiệp vụ xử lý kích hoạt.
- `VOID`: đã hủy khi chưa thu tiền, không nhận thanh toán mới.

Không còn trạng thái hóa đơn quá hạn, API đánh dấu quá hạn hoặc worker nhắc công nợ. `dueAt` vẫn là mốc snapshot của yêu cầu nguồn và dùng để đối chiếu idempotency; không tự chuyển trạng thái hóa đơn theo thời gian này.

Phiên thanh toán có trạng thái riêng: `CREATED`, `PENDING`, `SUCCEEDED`, `FAILED`, `CANCELLED`, `EXPIRED`. Phiên hết hạn/thất bại không đồng nghĩa hóa đơn đã hủy hoặc đã thanh toán. Web không tự suy diễn thanh toán thành công từ redirect hoặc ngày giờ.

AA chỉ đọc hóa đơn trong tenant của mình. AA được phát hành bản nháp và hủy hóa đơn chưa thu tiền thuộc khoản thu của hiệp hội; không tự sửa trạng thái đã thanh toán hay quản trị hóa đơn phí nền tảng. Các thao tác tiếp tục kiểm tra phiên bản và khóa giao dịch trên BE.

Migration `20261015233018_RetireInvoiceOverdueAndReminders` xóa bảng `PaymentReminder` và cập nhật ba CHECK constraint. Migration dừng nếu có lịch sử quá hạn hoặc nhắc việc chưa hủy, để dữ liệu cũ được xem xét trước. Giữ nguyên migration lịch sử; rollback schema không phục hồi các nhắc việc đã xóa.
