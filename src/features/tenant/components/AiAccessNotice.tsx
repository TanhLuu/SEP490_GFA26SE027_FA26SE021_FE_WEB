import { useCallback } from 'react';
import { Link } from 'react-router';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, buttonClassName } from '@/shared/ui';
import { tenantPaths } from '../tenantPaths';

const PACKAGE = { to: tenantPaths.subscription, label: 'Xem gói nền tảng' };
const SUPPORT = { to: tenantPaths.support, label: 'Liên hệ hỗ trợ' };

/** Tells the association admin when members cannot ask the AI assistant, so documents alone are not enough. */
export function AiAccessNotice({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => platformApi.featureSettings(tenantId, signal),
    [tenantId],
  );
  const { data, error } = useAsyncResource(load);
  const feature = data?.features.find((item) => item.code === 'AI_ACCESS');

  let notice: { title: string; until: string; link: typeof PACKAGE | typeof SUPPORT } | null = null;
  // The platform answers 409 only when no package is in effect.
  if (error?.status === 409)
    notice = {
      title: 'Hiệp hội chưa có gói nền tảng đang hiệu lực',
      until: 'hiệp hội có gói',
      link: PACKAGE,
    };
  // A suspended association already has its own banner; any other failed check says nothing rather than guess.
  else if (data?.tenantOperational && feature && !feature.operationalEnabled)
    notice = feature.platformEnabled
      ? {
          title: `Nền tảng đang tắt “${feature.name}”`,
          until: 'tính năng được bật lại',
          link: SUPPORT,
        }
      : {
          title: `Gói nền tảng hiện tại chưa có “${feature.name}”`,
          until: 'gói có tính năng này',
          link: PACKAGE,
        };
  if (!notice) return null;
  return (
    <Alert
      tone="warning"
      title={notice.title}
      action={
        <Link to={notice.link.to} className={buttonClassName('outline')}>
          {notice.link.label}
        </Link>
      }
    >
      Hội viên chưa hỏi được trợ lý AI. Bạn vẫn lưu được tài liệu để dùng khi {notice.until}.
    </Alert>
  );
}
