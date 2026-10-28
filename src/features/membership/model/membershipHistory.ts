import { text, type Row } from '@/shared/types/records';
export const historyNames: Record<string, string> = {
  ACTIVATED: 'Kích hoạt hội viên',
  APPROVED_PENDING_FEE: 'Chấp nhận gia nhập, chờ mua gói',
  PACKAGE_PAID: 'Đã thanh toán gói',
  PACKAGE_TERM_STARTED: 'Bắt đầu kỳ gói đã trả trước',
  PACKAGE_APPLIED_IMMEDIATELY: 'Áp dụng gói ngay, kết thúc sớm kỳ cũ',
  PACKAGE_VOID: 'Đã hủy yêu cầu mua hoặc gia hạn',
  PACKAGE_PAID_ACTIVATION_DEFERRED: 'Đã thanh toán, chờ khôi phục để kích hoạt',
  SUSPENDED: 'Tạm ngưng hội viên',
  RESTORED: 'Khôi phục hội viên',
  TERMINATED: 'Chấm dứt tư cách hội viên',
  LEFT: 'Doanh nghiệp rời hiệp hội',
  PACKAGE_TERM_ENDED: 'Kỳ gói đã kết thúc',
  REJOINED_PENDING_FEE: 'Được chấp nhận gia nhập lại',
  LEGACY_REQUEST_ARCHIVED: 'Yêu cầu cũ đã lưu trữ',
};
export function historicalReason(record: Row): string {
  const reason = text(record, 'reason');
  if (record.eventType !== 'LEGACY_REQUEST_ARCHIVED')
    return (
      (
        {
          VERIFIED_BILLING_PAID: 'Hệ thống đã xác nhận thanh toán',
          RECONCILED_BILLING_PAID: 'Hệ thống đã đối soát thanh toán',
          DEFERRED_BILLING_PAID: 'Kích hoạt kỳ gói đã thanh toán sau khi khôi phục',
          PREPAID_NEXT_TERM: 'Kỳ đã thanh toán nối tiếp kỳ trước, không quy đổi thời gian còn lại',
          BUYER_APPLIED_PREPAID_TERM:
            'Doanh nghiệp xác nhận dùng ngay kỳ đã trả tiền; không thu thêm tiền',
          MEMBERSHIP_SUSPENDED:
            'Đã nhận thanh toán. Kỳ gói chờ kích hoạt khi tư cách hội viên được khôi phục.',
          COMPANY_SUSPENDED:
            'Đã nhận thanh toán. Kỳ gói chờ kích hoạt khi doanh nghiệp được khôi phục.',
          PACKAGE_TERM_ENDED: 'Kỳ gói đã kết thúc',
        } as Record<string, string>
      )[reason] ?? reason
    );
  try {
    const request = JSON.parse(reason) as Row;
    const types: Record<string, string> = {
      LEAVE_ASSOCIATION: 'Rời hiệp hội',
      REACTIVATE: 'Khôi phục',
      UPGRADE_PACKAGE: 'Đổi gói',
      DOWNGRADE_PACKAGE: 'Đổi gói',
    };
    const states: Record<string, string> = {
      PENDING: 'Chưa xử lý (đã lưu trữ)',
      APPROVED: 'Đã chấp nhận',
      REJECTED: 'Đã từ chối',
      CANCELLED: 'Đã hủy',
    };
    return `${types[text(request, 'request_type')] ?? 'Yêu cầu cũ'} · ${states[text(request, 'status')] ?? 'Đã lưu trữ'}${request.reason ? ` · ${text(request, 'reason')}` : ''}`;
  } catch {
    return 'Yêu cầu cũ đã lưu trữ';
  }
}
