export const membershipStatus: Record<string, string> = {
  PENDING_FEE: 'Chờ chọn gói và thanh toán',
  ACTIVE: 'Đang hoạt động',
  EXPIRED: 'Gói đã hết hạn',
  SUSPENDED: 'Tạm ngưng tư cách hội viên',
  CANCELLED: 'Đã rời hoặc chấm dứt',
};
export const membershipNextStep: Record<string, string> = {
  PENDING_FEE: 'Chọn gói và thanh toán',
  ACTIVE: 'Xem gói và gia hạn',
  EXPIRED: 'Mua gói để tiếp tục',
  SUSPENDED: 'Xem lý do tạm ngưng',
  CANCELLED: 'Xem lịch sử tham gia',
};
export interface AssociationRelationship {
  tenantId: string;
  membershipId: string | null;
  membershipStatus: string | null;
  applicationId: string | null;
  applicationStatus: string | null;
}
export function relationshipLabel(item: AssociationRelationship | undefined): string | undefined {
  if (!item) return undefined;
  if (item.membershipId) return membershipStatus[item.membershipStatus ?? ''] ?? 'Đã tham gia';
  return item.applicationStatus === 'DRAFT' ? 'Có yêu cầu chưa gửi' : 'Đang chờ hiệp hội duyệt';
}
