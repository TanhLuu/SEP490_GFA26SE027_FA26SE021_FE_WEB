import { useCallback } from 'react';
import { legalApi } from '@/features/platform/model/legalVerification';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Icon } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';

/** Public trust mark: shown only when the platform has approved the association's legal dossier. */
export function LegalVerifiedBadge({
  tenantId,
  tone = 'light',
}: {
  tenantId: string;
  tone?: 'light' | 'dark';
}) {
  const loader = useCallback((signal: AbortSignal) => legalApi.badge(tenantId, signal), [tenantId]);
  const badge = useAsyncResource(loader);
  const data = badge.data;
  if (!data?.verified || !data.verifiedAt) return null;
  const style =
    tone === 'light'
      ? 'border-white/30 bg-white/10 text-white'
      : 'border-success/30 bg-success/10 text-success';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-caption font-semibold ${style}`}
      title={`Nền tảng BizConnect đã duyệt hồ sơ pháp lý ngày ${formatDateTime(data.verifiedAt)}`}
    >
      <Icon name="shield" className="h-3.5 w-3.5" />
      {data.reverificationOverdue
        ? 'Đã xác minh pháp lý · đang chờ cập nhật giấy tờ'
        : 'Đã xác minh pháp lý'}
    </span>
  );
}
