import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, Icon } from '@/shared/ui';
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
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  const { run, pending } = useSubmitAction(
    (signal, body: Parameters<typeof platformApi.createManagedTenant>[0]) =>
      platformApi.createManagedTenant(body, signal),
  );

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pending) {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [pending, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4.5 bg-slate-50/50">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              Tạo hiệp hội mới
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Tạo hiệp hội và cấp tài khoản ban đầu cho Quản trị viên hiệp hội.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {error ? (
            <div className="mb-4">
              <Alert tone="danger">{error}</Alert>
            </div>
          ) : null}

          {created ? (
            <div className="space-y-4">
              <Alert
                tone={created.emailAccepted ? 'success' : 'warning'}
                title="Hiệp hội đã được tạo"
              >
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
            <DataForm
              busy={pending}
              label="Tạo hiệp hội"
              fields={[
                { key: 'legalName', label: 'Tên hiệp hội', required: true, max: 255 },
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
                  setError(platformErrorMessage(result.error));
                }
                return false;
              }}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
