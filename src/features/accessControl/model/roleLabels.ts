import { type StatusTone } from '@/shared/ui';

import { type FormField } from '@/shared/ui/ManagementControls';

export const ROLE_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang sử dụng', tone: 'success' },
  INACTIVE: { label: 'Ngừng sử dụng', tone: 'neutral' },
};

export const roleFields: FormField[] = [
  { key: 'name', label: 'Tên vai trò', max: 150 },
  { key: 'description', label: 'Mô tả', kind: 'multiline', max: 2000 },
];
