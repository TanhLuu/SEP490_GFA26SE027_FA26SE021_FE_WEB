/** Billing records system changes in English; people read them in Vietnamese, on old invoices too. */
const REASONS: Record<string, string> = {
  'Invoice created': 'Tạo hóa đơn.',
  'Membership Fee obligation issued': 'Phát hành hóa đơn phí gói hội viên.',
  'Event Fee issued': 'Phát hành hóa đơn phí sự kiện.',
  'Platform subscription issued': 'Phát hành hóa đơn gói nền tảng.',
  'Unpaid event registration cancelled': 'Đăng ký sự kiện chưa thanh toán đã được hủy.',
  'Event registration cancelled': 'Đăng ký sự kiện đã được hủy.',
  'Unpaid purchase cancelled': 'Đơn mua chưa thanh toán đã được hủy.',
  'PayOS checkout ended without the full amount':
    'Phiên thanh toán PayOS kết thúc khi chưa nhận đủ tiền.',
  'PayOS confirmed closure of unpaid checkout':
    'PayOS xác nhận đã đóng phiên thanh toán chưa trả tiền.',
  'Payment time reconciled with verified PayOS bank transaction':
    'Cập nhật giờ thanh toán theo giao dịch ngân hàng PayOS đã xác nhận.',
};

/** Reasons typed by a person are kept as written. */
export function invoiceHistoryReason(reason: string): string {
  if (/^Verified \S+ payment$/.test(reason)) return 'Cổng thanh toán xác nhận đã nhận đủ tiền.';
  return REASONS[reason] ?? reason;
}
