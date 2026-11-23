import { StatusBadge } from '@/shared/ui';
import type { StatusTone } from '@/shared/ui/StatusBadge';
import { ROLE_STATUS } from '../model/roleLabels';

export function RoleStatusBadge({ status }: { status: string }) {
  const s = ROLE_STATUS[status] ?? { label: status, tone: 'neutral' as StatusTone };
  return <StatusBadge label={s.label} tone={s.tone} />;
}
