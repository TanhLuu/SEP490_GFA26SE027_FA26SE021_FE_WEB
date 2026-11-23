# Hóa đơn và phiên thanh toán

Payment status reports `remainingAmount: 0` for a VOID invoice. Its original total and paidAmount
remain historical financial values. A voided invoice cannot be resumed; select a new package purchase.

Cancelling an unpaid future Platform term through the existing subscription cancel API now waits
for Billing to close provider links and confirm invoice VOID before the term becomes CANCELLED.
A failure keeps the term pending and returns a conflict/unavailable response; retry is safe.
Verified cancellation of all uncollected checkout attempts also voids the invoice. Scheduling an ACTIVE term to end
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
collected funds blocks a new checkout pending reconciliation. Verified CANCELLED/EXPIRED with zero money and no other open attempt voids the unpaid invoice and synchronizes its source.

- `DRAFT`: bản nháp, chưa nhận thanh toán.
- `ISSUED`: đã phát hành, chờ thanh toán.
- `PAID`: Billing đã xác minh đủ tiền; service nghiệp vụ xử lý kích hoạt.
- `VOID`: đã hủy khi chưa thu tiền, không nhận thanh toán mới.

Không còn trạng thái hóa đơn quá hạn, API đánh dấu quá hạn hoặc worker nhắc công nợ. `dueAt` là hạn thanh toán, được gửi sang PayOS. Worker kiểm tra PayOS và chỉ hủy hóa đơn hết hạn khi xác nhận chưa nhận tiền.

Phiên thanh toán có trạng thái riêng: `CREATED`, `PENDING`, `SUCCEEDED`, `FAILED`, `CANCELLED`, `EXPIRED`. Phiên hết hạn/thất bại không đồng nghĩa hóa đơn đã hủy hoặc đã thanh toán. Web không tự suy diễn thanh toán thành công từ redirect hoặc ngày giờ.

AA chỉ đọc hóa đơn trong tenant của mình. AA được phát hành bản nháp và hủy hóa đơn chưa thu tiền thuộc khoản thu của hiệp hội; không tự sửa trạng thái đã thanh toán hay quản trị hóa đơn phí nền tảng. Các thao tác tiếp tục kiểm tra phiên bản và khóa giao dịch trên BE.

Migration `20261015233018_RetireInvoiceOverdueAndReminders` xóa bảng `PaymentReminder` và cập nhật ba CHECK constraint. Migration dừng nếu có lịch sử quá hạn hoặc nhắc việc chưa hủy, để dữ liệu cũ được xem xét trước. Giữ nguyên migration lịch sử; rollback schema không phục hồi các nhắc việc đã xóa.

Thanh toán toàn bộ: không chia khoản thu thành nhiều lần. Mỗi phiên mới yêu cầu đúng tổng hóa đơn chưa thu tiền. Tiền PayOS thực nhận chưa đủ được giữ ở providerAmountPaid để đối soát; hóa đơn vẫn ISSUED, không ghi nhận giao dịch thành công hoặc kích hoạt quyền lợi. DRAFT chỉ là bước lập hóa đơn nội bộ; ba luồng mua gói/sự kiện tự phát hành ngay trong cùng transaction.

## Quyền xem chi tiết và hủy khoản thu của bên nhận (18/10/2026)

SA được xem tổng thu và chi tiết hóa đơn/giao dịch/biên nhận của hiệp hội. Quyền hủy độc lập với quyền đọc: SA chỉ hủy khoản nền tảng nhận; AA chỉ hủy khoản hiệp hội mình nhận (phí hội viên hoặc sự kiện). Giữ kiểm tra version, đóng mọi đơn PayOS chưa nhận tiền, history/outbox; từ chối nếu đã nhận tiền, có kết quả chưa rõ hoặc provider lỗi. Người dùng không phải nhập lý do khi hủy.

Báo cáo tổng thu: `GET /billing-payment/api/admin/billing/association-revenue`; chi tiết hợp đồng ở [association-revenue-and-receiver-cancellation.md](association-revenue-and-receiver-cancellation.md). Chỉ cộng hóa đơn PAID đã xác minh đủ tiền theo paidAt và ngày Việt Nam; không cộng phí nền tảng, đơn chờ/đã hủy hay tiền PayOS chưa phân bổ. Từ báo cáo mở danh sách và từng hóa đơn.

Cấu hình merchant cho phép dùng chung Client ID, trả thêm sharedWithOtherUnits để cảnh báo; không cấp quyền truy cập chéo tenant, không đổi khóa/nơi nhận tiền. Giữ webhook chung. Không đổi schema hoặc dữ liệu hiện có.

## Lịch sử giao dịch của Business

`GET /billing-payment/api/billing/invoices` nhận IAM scope `COMPANY`. Chỉ SYSTEM BUSINESS_OWNER có scope doanh nghiệp hợp lệ được dùng: Billing tự buộc `payerType=COMPANY`, `payerId` bằng doanh nghiệp trong danh tính IAM. Không nhận mã doanh nghiệp khác từ client; bộ lọc payer khác trả 403 `INVOICE_READ_FORBIDDEN`.

Trả `Page<InvoiceResultV1>`: `{items,pageNumber,pageSize,total}`, giữ các bộ lọc `sourceType`, `status`, `tenantId`, `paidFromDate`/`paidToDate`, `page`/`pageSize`. Mặc định lấy mọi trạng thái và mọi hiệp hội của doanh nghiệp đó, bao gồm phí hội viên và phí sự kiện. Không kiểm tra tư cách hội viên hiện tại, nên rời hiệp hội vẫn xem được hóa đơn lịch sử. Quyền xem chi tiết dùng các API payer có sẵn: `checkout-summary`, `payment-attempts`; không mở quyền quản trị hóa đơn cho Business.

Biên nhận được Backend tự phát hành sau khi xác minh thanh toán đủ; không còn API/nút phát hành thủ công. Xem [hợp đồng biên nhận tự động](automatic-receipts.md).


## Mô tả hóa đơn và liên kết giao dịch (09/11/2026)

REST `InvoiceResultV1` có `description` (tối đa 200 ký tự), `priceSourceType`, `priceSourceId`. `InvoiceDetail` trả `{invoice,history}`; mô tả nằm ở `invoice.description`, thay cho mảng `lines`. Mỗi PaymentTransaction có một `invoiceId` bắt buộc; tiền đã nhận là tổng giao dịch PAYMENT SUCCEEDED của hóa đơn. Không đổi các trạng thái hay cơ chế xác minh thanh toán.

Proto gRPC giữ nguyên: adapter Billing dựng một item có quantity 1, unitPrice/lineTotal bằng subtotal và lineId bằng invoiceId. Các consumer gRPC giữ hợp đồng một item hiện có. Màn đăng ký hiệp hội qua Platform là REST passthrough, nên Web cũng đọc invoice.description ở màn này. Nguồn giá lịch sử là chuỗi được giữ nguyên, không cần bảng biểu phí cũ.
