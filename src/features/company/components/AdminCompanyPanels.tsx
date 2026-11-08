import { useState } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';
import { text, type Row } from '@/shared/types/records';
import { Alert } from '@/shared/ui';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { adminCompanyApi } from '../api/companyApi';
import { accountStatuses, date, statusErrors } from '../model/adminCompanyLabels';

/** Platform suspension of the company itself; owner accounts are locked separately on the account page. */
export function CompanyStatusPanel({
  company,
  changedBy,
  onChanged,
}: {
  company: Row;
  changedBy: string;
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
  return (
    <RecordPanel title="Trạng thái hoạt động">
      {status === 'SUSPENDED' ? (
        <Alert tone="warning">
          Doanh nghiệp đang bị đình chỉ: không đăng bài, kết nối, tham gia sự kiện, mua hoặc gia hạn
          gói. Người đại diện vẫn đăng nhập được để xem lý do và hóa đơn.
        </Alert>
      ) : null}
      {text(company, 'statusReason') ? (
        <RecordFacts
          value={company}
          fields={{ statusReason: 'Lý do gần nhất', statusChangedAt: 'Thời điểm' }}
          renderValue={(key) =>
            key === 'statusChangedAt' ? date(company[key]) : text(company, key)
          }
        />
      ) : null}
      {changedBy ? (
        <p className="mt-2 text-caption text-fg-muted">
          Người thực hiện: <EntityName kind="account" id={changedBy} />
        </p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="mt-3 flex flex-wrap gap-3">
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
        ) : null}
        {status === 'SUSPENDED' ? (
          <ConfirmOperation
            title="Khôi phục doanh nghiệp"
            variant="primary"
            reason
            busy={busy}
            disabled={busy}
            description="Doanh nghiệp hoạt động lại. Gói đã thanh toán trong thời gian đình chỉ sẽ được kích hoạt. Tài khoản bị khóa và hội viên bị hiệp hội tạm ngưng vẫn giữ nguyên."
            onConfirm={(reason) => change('restore', reason)}
          />
        ) : null}
      </div>
    </RecordPanel>
  );
}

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
  return (
    <RecordPanel title="Người đại diện">
      <ResourceFeedback {...resource} />
      {resource.data?.map((account) => {
        const status = text(account, 'status');
        return (
          <div key={text(account, 'accountId')} className="py-2">
            {companyActive && status === 'SUSPENDED' ? (
              <Alert tone="warning">
                Doanh nghiệp đang hoạt động — tài khoản đại diện này bị khóa.
              </Alert>
            ) : null}
            <RecordFacts
              value={{ ...account, phone: text(account, 'phone') || 'Không có' }}
              fields={{
                displayName: 'Tên người đại diện',
                email: 'Email tài khoản',
                phone: 'Số điện thoại tài khoản',
                status: 'Trạng thái tài khoản',
                statusReason: 'Lý do',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (accountStatuses[status] ?? status)
                  : text(account, key) || 'Không có'
              }
            />
            <Link
              className="text-primary underline"
              to={`/admin/accounts/${text(account, 'accountId')}`}
            >
              Quản lý tài khoản
            </Link>
          </div>
        );
      })}
      {resource.data?.length === 0 ? <p>Chưa có tài khoản Business nào.</p> : null}
    </RecordPanel>
  );
}
