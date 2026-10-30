import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthSession } from '@/core/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button } from '@/shared/ui';

/**
 * After the initial payment is verified, Platform provisions the tenant and IAM grants
 * ASSOCIATION_ADMIN asynchronously. The assigned administrator enters the association area only when IAM's live
 * answer for that exact tenant reports the role — never because a payment page said "paid".
 */
export function ActivationCheck({ tenantId }: { tenantId: string }) {
  const session = useAuthSession();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const check = useSubmitAction(() => session.verifyScope('TENANT', tenantId));

  async function verify() {
    setMessage(null);
    const result = await check.run();
    if (result.status === 'success' && result.value) {
      await navigate('/association');
      return;
    }
    if (result.status === 'skipped') return;
    setMessage(
      result.status === 'success'
        ? 'Quyền Quản trị hiệp hội chưa sẵn sàng. Việc khởi tạo có thể mất vài phút; vui lòng kiểm tra lại sau.'
        : 'Không kiểm tra được quyền truy cập lúc này. Vui lòng thử lại sau.',
    );
  }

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
