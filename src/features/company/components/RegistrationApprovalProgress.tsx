import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { text, type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';

const CHECK_INTERVAL = 5_000;

/** Approval is business evidence; only IAM's live Company access can open the directory. */
export function RegistrationApprovalProgress({
  registration,
  source,
}: {
  registration?: Row;
  source: { reload: () => void; loading: boolean; busy: boolean };
}) {
  const session = useAuthSession();
  const { account, accessContext } = useAuth();
  const navigate = useNavigate();
  const current = useRef(source);
  useEffect(() => {
    current.current = source;
  }, [source]);
  const checkNow = useRef<() => void>(() => {});
  const [message, setMessage] = useState('');
  const status = text(registration ?? {}, 'status');
  const companyId = text(registration ?? {}, 'companyId');
  const registrationId = text(registration ?? {}, 'registrationId');
  // Opening an old approved dossier from the operational workspace must remain possible.
  const [operationalOnEntry] = useState(() => accessContext.status === 'resolved');
  const accountId = account?.id;
  const enabled =
    !!accountId &&
    !operationalOnEntry &&
    ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(status);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let checking = false;
    async function check() {
      if (
        disposed ||
        checking ||
        document.visibilityState === 'hidden' ||
        current.current.loading ||
        current.current.busy
      )
        return;
      if (status !== 'APPROVED') {
        current.current.reload();
        return;
      }
      checking = true;
      try {
        const context = await session.refreshAccessContext();
        if (disposed || session.getSnapshot().account?.id !== accountId) return;
        if (
          context.status === 'resolved' &&
          context.role === 'BUSINESS_OWNER' &&
          context.scopeType === 'COMPANY' &&
          companyId &&
          context.scopeId?.toLowerCase() === companyId.toLowerCase()
        ) {
          void navigate('/business/membership-applications/new', { replace: true });
        } else {
          setMessage(
            'Hồ sơ đã duyệt. Hệ thống đang hoàn tất quyền truy cập và sẽ tự mở danh sách hiệp hội.',
          );
        }
      } catch (error) {
        if (!disposed)
          setMessage(getErrorMessage(normalizeError(error)) + ' Hệ thống sẽ tự kiểm tra lại.');
      } finally {
        checking = false;
      }
    }
    const recheck = () => {
      void check();
    };
    checkNow.current = recheck;
    if (status === 'APPROVED') recheck();
    const timer = window.setInterval(recheck, CHECK_INTERVAL);
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', recheck);
      document.removeEventListener('visibilitychange', recheck);
      checkNow.current = () => {};
    };
  }, [enabled, status, registrationId, companyId, accountId, session, navigate]);

  if (!enabled) return null;
  return (
    <div className="space-y-3">
      <p role="status">
        {status === 'APPROVED'
          ? message || 'Hồ sơ đã duyệt. Đang mở danh sách hiệp hội…'
          : 'Hệ thống tự cập nhật kết quả xét duyệt. Bạn không cần tải lại trang.'}
      </p>
      {status === 'APPROVED' && message ? (
        <Button variant="outline" onClick={() => checkNow.current()}>
          Kiểm tra lại
        </Button>
      ) : null}
    </div>
  );
}
