import { StatusBadge as StatusPill, type StatusTone } from '@/shared/ui';

const statusPresentation: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  PENDING_VERIFICATION: { label: 'Chờ xác minh email', tone: 'warning' },
  SUSPENDED: { label: 'Tạm khóa', tone: 'warning' },
  DEACTIVATED: { label: 'Đã vô hiệu hóa', tone: 'neutral' },
};

export function AccountStatusBadge({ value }: { value: string }) {
  const presentation = statusPresentation[value];
  return <StatusPill label={presentation?.label ?? value} tone={presentation?.tone ?? 'neutral'} />;
}
