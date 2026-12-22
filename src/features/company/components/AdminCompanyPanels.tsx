import { useState } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';
import { text, type Row } from '@/shared/types/records';
import { Alert, ErrorBlock, LoadingBlock, StatusBadge } from '@/shared/ui';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { adminCompanyApi } from '../api/companyApi';
import { accountStatuses, date, statusErrors } from '../model/adminCompanyLabels';

/**
 * Header action of the company page: suspend an active company or restore a suspended one, with a
 * reason. Owner accounts are locked separately on the account page.
 */
export function CompanyStatusAction({
  company,
  onChanged,
}: {
  company: Row;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = text(company, 'status');
  const companyId = text(company, 'companyId');
  async function change(action: 'suspend' | 'restore', reason: string) {
    setBusy(true);
    setError('');
    try {
      await adminCompanyApi.act(companyId, action, reason, Number(company.version ?? 0), {
        replayOnUnauthorized: false,
      });
      onChanged();
      return true;
    } catch (cause) {
      const code = normalizeError(cause).code ?? '';
      setError(statusErrors[code] ?? 'Chưa đổi được trạng thái doanh nghiệp. Vui lòng thử lại.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (status !== 'ACTIVE' && status !== 'SUSPENDED') return null;
  return (
    <div className="flex flex-col items-end gap-1">
      {status === 'ACTIVE' ? (
        <ConfirmOperation
          title="Đình chỉ doanh nghiệp"
          variant="danger"
          reason
          busy={busy}
          disabled={busy}
          description="Chặn hoạt động nghiệp vụ của doanh nghiệp. Tài khoản đại diện và tư cách hội viên không bị thay đổi; hồ sơ, hóa đơn và lịch sử được giữ nguyên."
          onConfirm={(reason) => change('suspend', reason)}
        />
      ) : (
        <ConfirmOperation
          title="Khôi phục doanh nghiệp"
          variant="primary"
          reason
          busy={busy}
          disabled={busy}
          description="Doanh nghiệp hoạt động lại. Gói đã thanh toán trong thời gian đình chỉ sẽ được kích hoạt. Yêu cầu xác minh lại đã quá hạn được thêm 14 ngày để nộp. Tài khoản bị khóa và hội viên bị hiệp hội tạm ngưng vẫn giữ nguyên."
          onConfirm={(reason) => change('restore', reason)}
        />
      )}
      {error ? <p className="max-w-xs text-right text-xs text-danger">{error}</p> : null}
    </div>
  );
}

/** Why the company was last suspended or restored, shown above the tabs while it matters. */
export function CompanyStatusNote({ company, changedBy }: { company: Row; changedBy: string }) {
  const suspended = text(company, 'status') === 'SUSPENDED';
  const reason = text(company, 'statusReason');
  if (!suspended && !reason) return null;
  return (
    <Alert tone={suspended ? 'warning' : 'info'}>
      {suspended ? (
        <p className="font-semibold">
          Doanh nghiệp đang bị đình chỉ: không đăng bài, kết nối, tham gia sự kiện, mua hoặc gia hạn
          gói. Người đại diện vẫn đăng nhập được để xem lý do và hóa đơn.
        </p>
      ) : (
        <p className="font-semibold">Lần đổi trạng thái gần nhất</p>
      )}
      {reason ? (
        <p className="mt-1">
          Lý do: {reason} · {date(company.statusChangedAt)}
          {changedBy ? (
            <>
              {' · '}
              <EntityName kind="account" id={changedBy} />
            </>
          ) : null}
        </p>
      ) : null}
    </Alert>
  );
}

/**
 * The company's Business owner (normally one account), as a group inside the overview: name, contact,
 * account status and a link to the account page. Companies have no staff or custom roles.
 */
export function CompanyOwnerContacts({
  companyId,
  companyActive,
}: {
  companyId: string;
  companyActive: boolean;
}) {
  const resource = useResource<Row[]>(
    (signal) => adminCompanyApi.owners(companyId, signal),
    [companyId],
  );
  const owners = resource.data ?? [];
  return (
    <section aria-label="Người đại diện" className="flex flex-col gap-2.5">
      <h3 className="text-[12.5px] font-semibold! text-fg-secondary">Người đại diện</h3>
      {resource.error ? (
        <ErrorBlock error={resource.error} onRetry={resource.reload} />
      ) : !resource.data ? (
        <LoadingBlock rows={1} />
      ) : owners.length === 0 ? (
        <p className="text-sm text-fg-secondary">Chưa có tài khoản đại diện.</p>
      ) : (
        owners.map((account) => {
          const status = text(account, 'status');
          const locked = status === 'SUSPENDED';
          return (
            <div key={text(account, 'accountId')} className="flex flex-col gap-1.5">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Họ tên', text(account, 'displayName') || 'Chưa có tên'],
                  ['Email tài khoản', text(account, 'email')],
                  ['Số điện thoại', text(account, 'phone') || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 border-0! py-0!">
                    <dt className="mb-0.5! text-[12.5px] text-fg-muted">{label}</dt>
                    <dd className="truncate text-sm font-medium text-fg" title={value}>
                      {value}
                    </dd>
                  </div>
                ))}
                <div className="min-w-0 border-0! py-0!">
                  <dt className="mb-0.5! text-[12.5px] text-fg-muted">Tài khoản</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={accountStatuses[status] ?? status}
                      tone={status === 'ACTIVE' ? 'success' : locked ? 'warning' : 'neutral'}
                    />
                    <Link
                      to={`/admin/accounts/${text(account, 'accountId')}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Mở tài khoản
                    </Link>
                  </dd>
                </div>
              </dl>
              {companyActive && locked ? (
                <p className="text-xs text-warning">
                  Doanh nghiệp vẫn hoạt động nhưng tài khoản đại diện bị khóa
                  {text(account, 'statusReason') ? `: ${text(account, 'statusReason')}` : '.'}
                </p>
              ) : null}
            </div>
          );
        })
      )}
    </section>
  );
}
