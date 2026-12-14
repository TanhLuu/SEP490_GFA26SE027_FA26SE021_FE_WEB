import type { Role } from '../api/governanceApi';

/** A role still held by Staff cannot be stopped: it would leave them signed in with no access. */
export const stopBlocked = (role: Role | null) =>
  role?.status === 'ACTIVE' && (role.activeHolders ?? 0) > 0;

export function statusDescription(role: Role | null) {
  if (!role) return undefined;
  if (role.status !== 'ACTIVE') return role.name;
  return stopBlocked(role)
    ? `Còn ${role.activeHolders} nhân sự đang giữ ${role.name}. Đổi vai trò cho họ ở trang Nhân sự trước khi ngừng sử dụng.`
    : `Không gán được ${role.name} cho nhân sự cho tới khi sử dụng lại.`;
}
