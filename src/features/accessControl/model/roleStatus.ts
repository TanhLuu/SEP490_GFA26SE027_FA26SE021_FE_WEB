import type { Role } from '../api/governanceApi';

/** A role still held by Staff cannot be stopped: it would leave them signed in with no access. */
export const stopBlocked = (role: Role | null) =>
  role?.status === 'ACTIVE' && (role.activeHolders ?? 0) > 0;

export const roleInUse = (role: string, holders: string) =>
  `${role} đang được sử dụng nên chưa thể ngừng dùng. Vui lòng đổi vai trò cho ${holders} nhân sự đang giữ ở trang Nhân sự.`;

export function statusDescription(role: Role | null) {
  if (!role) return undefined;
  if (role.status !== 'ACTIVE') return role.name;
  return stopBlocked(role)
    ? roleInUse(role.name, String(role.activeHolders))
    : `Không gán được ${role.name} cho nhân sự cho tới khi sử dụng lại.`;
}
