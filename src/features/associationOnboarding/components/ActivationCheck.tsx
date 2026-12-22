import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthSession } from '@/core/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button } from '@/shared/ui';

/**
 * After the initial payment is verified, Platform provisions the tenant and IAM grants
 * ASSOCIATION_ADMIN asynchronously. The assigned administrator enters the association area only when IAM's live
 * answer for that exact tenant reports the role — never because a payment page said "paid".
 */
export function ActivationCheck({
  tenantId,
  autoCheck = false,
}: {
  tenantId: string;
  /** Automatically check IAM after a verified initial payment. */
  autoCheck?: boolean;
}) {
  const session = useAuthSession();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const check = useSubmitAction(async () => {
    const page = window.location.pathname;
    const ready = await session.verifyScope('TENANT', tenantId);
    // The granted role swaps the shell around this page and unmounts this component, so the move
    // happens here and not after the result; not when the person has already gone elsewhere.
    if (ready && window.location.pathname === page)
      await navigate('/association', { replace: true });
    return ready;
  });
  const runCheck = check.run;

  const verify = useCallback(
    async (showPendingMessage = true) => {
      setMessage(null);
      const result = await runCheck();
      if (result.status === 'success' && result.value) return true;
      if (result.status === 'skipped') return false;
      if (showPendingMessage) {
        setMessage(
          result.status === 'success'
            ? 'Quyền Quản trị hiệp hội chưa sẵn sàng. Việc khởi tạo có thể mất vài phút; vui lòng kiểm tra lại sau.'
            : 'Không kiểm tra được quyền truy cập lúc này. Vui lòng thử lại sau.',
        );
      }
      return false;
    },
    [runCheck],
  );

  useEffect(() => {
    if (!autoCheck) return;
    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;
    const checkAccess = async () => {
      attempts += 1;
      const ready = await verify(false);
      if (cancelled || ready) return;
      if (attempts < 12) {
        timer = window.setTimeout(() => void checkAccess(), 5000);
      } else {
        setMessage(
          'Thanh toán đã được xác nhận. Hệ thống vẫn đang cấp quyền truy cập; bạn có thể kiểm tra lại sau.',
        );
      }
    };
    void checkAccess();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [autoCheck, verify]);

  return (
    <div className="flex flex-col gap-3">
      <Alert tone="info" title="Kích hoạt quyền Quản trị hiệp hội">
        Khi quyền được cấp, các phiên đăng nhập hiện tại có thể kết thúc và bạn cần đăng nhập lại.
        Tài khoản Quản trị hiệp hội bắt buộc thiết lập xác thực hai lớp ở lần đăng nhập đó.
      </Alert>
      {message ? <Alert tone="warning">{message}</Alert> : null}
      <div>
        <Button variant="outline" loading={check.pending} onClick={() => void verify()}>
          Kiểm tra quyền truy cập
        </Button>
      </div>
    </div>
  );
}
