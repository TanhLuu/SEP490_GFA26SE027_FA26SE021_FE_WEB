import { useState } from 'react';
import { Link, Outlet, Navigate, useNavigate } from 'react-router';

import { useAuth, useAuthSession } from '@/core/auth';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { Button, Alert } from '@/shared/ui';
import { RecordPanel } from '@/shared/ui/RecordView';
import { RecordForm } from '@/shared/ui/RecordForm';

export function ScopeGate({ type }: { type: 'COMPANY' | 'TENANT' }) {
  const { accessContext } = useAuth();
  return accessContext.status === 'resolved' &&
    accessContext.scopeType === type &&
    accessContext.scopeId ? (
    <Outlet />
  ) : (
    <Navigate to={type === 'COMPANY' ? '/company-access' : '/membership-access'} replace />
  );
}
export function ScopeAccessPage({ type = 'COMPANY' }: { type?: 'COMPANY' | 'TENANT' }) {
  const session = useAuthSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <div className="w-full max-w-3xl space-y-6">
      <RecordPanel
        title={type === 'COMPANY' ? 'Kiểm tra quyền chủ doanh nghiệp' : 'Kiểm tra quyền hiệp hội'}
      >
        <Alert>
          Tham chiếu chỉ chọn phạm vi kiểm tra. Quyền được xác nhận bởi IAM; doanh nghiệp được duyệt
          chưa tự cấp quyền chủ sở hữu.
        </Alert>
        {message ? <Alert>{message}</Alert> : null}
        <RecordForm
          fields={[
            {
              key: 'scopeId',
              label: type === 'COMPANY' ? 'Mã doanh nghiệp' : 'Mã hiệp hội',
              kind: 'reference',
              required: true,
            },
          ]}
          busy={busy}
          label="Kiểm tra quyền với IAM"
          onSave={async (f) => {
            setBusy(true);
            try {
              const found = await session.verifyScope(type, String(f.scopeId));
              const context = session.getSnapshot().accessContext;
              if (
                found &&
                context.status === 'resolved' &&
                context.role === (type === 'COMPANY' ? 'BUSINESS_OWNER' : 'ASSOCIATION_ADMIN')
              )
                void navigate(
                  type === 'COMPANY' ? '/business/company' : '/association/memberships',
                );
              else
                setMessage(
                  'Quyền tại phạm vi này đang chờ xác nhận. Bạn có thể tiếp tục dùng tài khoản.',
                );
            } catch (error) {
              setMessage(getErrorMessage(normalizeError(error)));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Link className="mt-4 block text-primary underline" to="/account">
          Về tài khoản
        </Link>
      </RecordPanel>
      <Link className="text-primary underline" to="/business-registration">
        Đăng ký doanh nghiệp
      </Link>
    </div>
  );
}
export function CapabilityHome({
  association = false,
  admin = false,
}: {
  association?: boolean;
  admin?: boolean;
}) {
  const links: Array<[string, string]> = admin
    ? [['/admin/company-registrations', 'Xét duyệt doanh nghiệp']]
    : association
      ? [
          ['/association/membership-applications', 'Hồ sơ hội viên'],
          ['/association/memberships', 'Hội viên'],
          ['/association/membership-invitations', 'Lời mời'],
          ['/association/membership-tiers', 'Hạng và quyền lợi'],
          ['/association/membership-requirements', 'Yêu cầu hồ sơ'],
          ['/association/membership-tags', 'Nhãn hội viên'],
          ['/association/unit-types', 'Loại đơn vị'],
          ['/association/units', 'Đơn vị'],
          ['/association/membership-changes', 'Yêu cầu thay đổi'],
          ['/association/member-offers', 'Ưu đãi hội viên'],
          ['/association/billing', 'Phí và thanh toán'],
        ]
      : [
          ['/business/company', 'Doanh nghiệp'],
          ['/business/memberships', 'Hội viên'],
          ['/business/membership-applications', 'Hồ sơ'],
          ['/business/membership-invitations', 'Lời mời'],
          ['/business/offers', 'Ưu đãi'],
          ['/business/payments', 'Thanh toán'],
        ];
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">
        {admin
          ? 'Khu vực quản trị nền tảng'
          : association
            ? 'Khu vực hiệp hội'
            : 'Khu vực doanh nghiệp'}
      </h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {links.map(([to, title]) => (
          <RecordPanel key={to} title={title}>
            <Link className="text-primary underline" to={to}>
              Mở {title.toLowerCase()}
            </Link>
          </RecordPanel>
        ))}
      </div>
      <Button variant="outline" onClick={() => window.location.reload()}>
        Tải lại dữ liệu phiên
      </Button>
    </div>
  );
}
