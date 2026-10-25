import { useState } from 'react';
import { Link } from 'react-router';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { DataForm } from '@/shared/ui/ManagementControls';
import { platformApi } from '../api/platformApi';
import { platformErrorMessage } from '../model/platformErrors';

export interface CreateTenantModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (created: { tenantId: string; emailAccepted: boolean }) => void;
}

export function CreateTenantModal({ open, ...props }: CreateTenantModalProps) {
  return open ? <CreateTenantForm {...props} /> : null;
}

function CreateTenantForm({ onClose, onSuccess }: Omit<CreateTenantModalProps, 'open'>) {
  // Each opening owns its state; failed retries retain the same request ID.
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const [created, setCreated] = useState<{ tenantId: string; emailAccepted: boolean } | null>(null);
  const [error, setError] = useState('');

  const { run, pending } = useSubmitAction(
    (signal, body: Parameters<typeof platformApi.createManagedTenant>[0]) =>
      platformApi.createManagedTenant(body, signal),
  );

  return (
    <FormDialog
      open
      title="Tạo hiệp hội mới"
      description="Tạo hiệp hội và cấp tài khoản ban đầu cho Quản trị viên hiệp hội."
      busy={pending}
      dismissOnBackdrop={false}
      onClose={onClose}
    >
      {error ? (
        <div className="mb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}

      {created ? (
        <div className="space-y-4">
          <Alert tone={created.emailAccepted ? 'success' : 'warning'} title="Hiệp hội đã được tạo">
            {created.emailAccepted
              ? 'Email mật khẩu tạm đã được SMTP chấp nhận.'
              : 'Email mật khẩu tạm chưa được xác nhận gửi. Kiểm tra cấu hình SMTP và mẫu email; tài khoản có thể dùng Quên mật khẩu để khôi phục truy cập.'}
            <Link
              className="mt-3 inline-block font-medium text-primary hover:underline"
              to={`/admin/tenants/${created.tenantId}`}
              onClick={onClose}
            >
              Xem chi tiết hiệp hội vừa tạo &rarr;
            </Link>
          </Alert>

          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      ) : (
        <div className="sa-create-tenant-form">
          <DataForm
            busy={pending}
            onCancel={onClose}
            label={pending ? 'Đang tạo…' : 'Tạo hiệp hội'}
            fields={[
              {
                section: 'Thông tin hiệp hội',
                key: 'legalName',
                label: 'Tên hiệp hội',
                required: true,
                max: 255,
              },
              { key: 'shortName', label: 'Tên viết tắt', max: 100 },
              {
                key: 'contactEmail',
                label: 'Email liên hệ',
                kind: 'email',
                required: true,
                max: 320,
              },
              { key: 'contactPhone', label: 'Số điện thoại', max: 10 },
              { key: 'addressText', label: 'Địa chỉ', max: 500 },
              {
                section: 'Quản trị viên ban đầu',
                key: 'administratorName',
                label: 'Tên quản trị hiệp hội',
                required: true,
                max: 150,
              },
              {
                key: 'administratorEmail',
                label: 'Email tài khoản quản trị mới',
                kind: 'email',
                required: true,
                max: 320,
              },
            ]}
            onSave={async (values) => {
              setError('');
              const phone = String(values.contactPhone ?? '').trim();
              if (phone && !/^0[0-9]{9}$/.test(phone)) {
                setError('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.');
                return false;
              }
              const result = await run({
                clientRequestId,
                legalName: String(values.legalName),
                shortName: values.shortName ? String(values.shortName) : null,
                contactEmail: String(values.contactEmail),
                contactPhone: values.contactPhone ? String(values.contactPhone) : null,
                addressText: values.addressText ? String(values.addressText) : null,
                administratorName: String(values.administratorName),
                administratorEmail: String(values.administratorEmail),
              });
              if (result.status === 'success') {
                setCreated(result.value);
                onSuccess?.(result.value);
                return true;
              }
              if (result.status === 'error') {
                setError(
                  platformErrorMessage(result.error, {
                    conflict:
                      'Email quản trị hoặc mã yêu cầu tạo hiệp hội đã được sử dụng. Hãy kiểm tra tài khoản và danh sách hiệp hội đã có; dùng email quản trị chưa đăng ký nếu muốn tạo mới.',
                  }),
                );
              }
              return false;
            }}
          />
        </div>
      )}
    </FormDialog>
  );
}
