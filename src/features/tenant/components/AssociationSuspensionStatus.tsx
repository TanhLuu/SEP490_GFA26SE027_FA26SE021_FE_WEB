import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { Button, FormDialog } from '@/shared/ui';

/** Keeps the suspension visible in the shell without occupying the page's action area. */
export function AssociationSuspensionStatus({ reason }: { reason?: string | null }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { accessContext } = useAuth();
  // Legal documents are handled by the Association Admin only.
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  return (
    <>
      <Button
        variant="warning"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
        Tạm đình chỉ
      </Button>
      <FormDialog open={open} title="Hiệp hội đang tạm đình chỉ" size="md" onClose={close}>
        <div className="flex flex-col gap-4 text-body text-fg-secondary">
          {reason ? <p className="break-words">Lý do: {reason}</p> : null}
          <p>
            {admin
              ? 'Bạn vẫn xem được thông tin, hóa đơn, bổ sung hồ sơ pháp lý và gửi hỗ trợ.'
              : 'Bạn vẫn xem được thông tin và gửi hỗ trợ. Quản trị hiệp hội sẽ bổ sung hồ sơ pháp lý.'}
          </p>
          <div className="flex flex-wrap gap-4">
            {admin ? (
              <Link
                className="text-primary underline"
                to="/association/legal-documents"
                onClick={close}
              >
                Bổ sung hồ sơ pháp lý
              </Link>
            ) : null}
            <Link className="text-primary underline" to="/association/support" onClick={close}>
              Gửi hỗ trợ
            </Link>
          </div>
        </div>
      </FormDialog>
    </>
  );
}
