import { RegistrationQueuePage, RegistrationDetailPage } from './RegistrationPages';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, PageHeader } from '@/shared/ui';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API } from '../model/companyContracts';

const statuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Tạm ngưng',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_FEE: 'Chờ thanh toán',
  EXPIRED: 'Hết hạn',
  LEFT: 'Đã rời hiệp hội',
};
const accountStatuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Đang bị khóa',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_VERIFICATION: 'Chưa xác minh email',
};
const statusErrors: Record<string, string> = {
  CONCURRENCY_CONFLICT: 'Doanh nghiệp vừa được cập nhật. Tải lại trang rồi thử lại.',
  INVALID_COMPANY_TRANSITION: 'Trạng thái doanh nghiệp đã thay đổi. Tải lại trang rồi thử lại.',
  COMPANY_STATUS_REASON_REQUIRED: 'Cần nhập lý do (tối đa 500 ký tự).',
  BILLING_UNAVAILABLE:
    'Chưa kiểm tra được hóa đơn đã thanh toán. Doanh nghiệp chưa được khôi phục, vui lòng thử lại.',
};
const inputClass = 'min-h-11 rounded-sm border border-border bg-surface p-2';
const date = (value: unknown) => (value ? new Date(String(value)).toLocaleString('vi-VN') : '—');

export function AdminCompaniesPage() {
  const [params, setParams] = useSearchParams();
  const registrations = params.get('tab') === 'registrations';
  return (
    <div className="w-full max-w-6xl space-y-5">
      <PageHeader
        title="Doanh nghiệp"
        description="Xét duyệt hồ sơ và quản lý doanh nghiệp đã được xác minh."
      />
      <div
        className="flex flex-wrap gap-3"
        role="tablist"
        aria-label="Quản lý doanh nghiệp"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? false : event.key === 'End' ? true : !registrations;
          setParams(next ? { tab: 'registrations' } : {});
          event.currentTarget
            .querySelector<HTMLButtonElement>(`#company-tab-${next ? 'registrations' : 'verified'}`)
            ?.focus();
        }}
      >
        <Button
          id="company-tab-verified"
          aria-controls="company-tab-panel"
          tabIndex={!registrations ? 0 : -1}
          role="tab"
          aria-selected={!registrations}
          variant={!registrations ? 'primary' : 'outline'}
          onClick={() => setParams({})}
        >
          Doanh nghiệp đã duyệt
        </Button>
        <Button
          id="company-tab-registrations"
          aria-controls="company-tab-panel"
          tabIndex={registrations ? 0 : -1}
          role="tab"
          aria-selected={registrations}
          variant={registrations ? 'primary' : 'outline'}
          onClick={() => setParams({ tab: 'registrations' })}
        >
          Hồ sơ đăng ký
        </Button>
      </div>
      <div
        id="company-tab-panel"
        role="tabpanel"
        aria-labelledby={`company-tab-${registrations ? 'registrations' : 'verified'}`}
      >
        {registrations ? <RegistrationQueuePage /> : <CompanyDirectory />}
      </div>
    </div>
  );
}

function CompanyDirectory() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const resource = useResource<Row>(`${COMPANY_API}/admin/companies`, {
    search: filters.search || null,
    status: filters.status || null,
    page,
    pageSize: 20,
  });
  return (
    <div className="w-full max-w-6xl space-y-5">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters({ search: search.trim(), status });
          setPage(1);
        }}
      >
        <label className="flex flex-col gap-1">
          Tên doanh nghiệp hoặc mã số thuế
          <input
            className={inputClass}
            maxLength={255}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          Trạng thái
          <select
            className={inputClass}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Tất cả</option>
            {['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].map((value) => (
              <option key={value} value={value}>
                {statuses[value]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Tìm kiếm</Button>
      </form>
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <RecordPanel title="Danh sách doanh nghiệp">
          {rows(resource.data.items).length === 0 ? (
            <p>Không có doanh nghiệp khớp bộ lọc.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {[
                      'Doanh nghiệp',
                      'Mã số thuế',
                      'Trạng thái',
                      'Ngày duyệt',
                      'Hiệp hội đang tham gia',
                      'Thao tác',
                    ].map((label) => (
                      <th key={label} className="p-3">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows(resource.data.items).map((company) => (
                    <tr key={text(company, 'companyId')} className="border-t border-border">
                      <td className="p-3">
                        {text(company, 'displayName') || text(company, 'legalName')}
                      </td>
                      <td className="p-3">{text(company, 'taxId')}</td>
                      <td className="p-3">
                        {statuses[text(company, 'status')] ?? 'Chưa xác định'}
                      </td>
                      <td className="p-3">{date(company.verifiedAt)}</td>
                      <td className="p-3">{Number(company.activeMemberships ?? 0)}</td>
                      <td className="p-3">
                        <Link
                          className="text-primary underline"
                          aria-label={`Xem ${text(company, 'displayName') || text(company, 'legalName')}`}
                          to={`/admin/companies/${text(company, 'companyId')}`}
                        >
                          Xem
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PageControls
            page={page}
            total={Number(resource.data.total)}
            onPage={setPage}
            disabled={resource.loading || !!resource.error}
          />
        </RecordPanel>
      ) : null}
    </div>
  );
}

export function AdminCompanyDetailPage() {
  const { companyId = '', id = '' } = useParams();
  const resource = useResource<Row>(
    companyId
      ? `${COMPANY_API}/admin/companies/${companyId}`
      : `${COMPANY_API}/admin/business-registrations/${id}`,
  );
  const profile = resource.data && companyId ? row(resource.data.profile) : null;
  const company = resource.data ? row(companyId ? profile?.company : resource.data.company) : null;
  const resolvedCompanyId = companyId || (company ? text(company, 'companyId') : '');
  const registrationId = companyId ? text(resource.data ?? {}, 'registrationId') : id;
  return (
    <div className="w-full max-w-5xl space-y-5">
      <PageHeader
        title={
          company
            ? text(company, 'displayName') || text(company, 'legalName')
            : 'Chi tiết doanh nghiệp'
        }
      />
      <Link
        className="text-primary underline"
        to={companyId ? '/admin/companies' : '/admin/companies?tab=registrations'}
      >
        Về danh sách doanh nghiệp
      </Link>
      <ResourceFeedback {...resource} />
      {resource.error?.status === 404 ? (
        <Alert>Doanh nghiệp không tồn tại hoặc chưa được duyệt.</Alert>
      ) : null}
      {company ? (
        <>
          <RecordPanel title="Thông tin doanh nghiệp">
            <RecordFacts
              value={{
                ...company,
                email: text(company, 'email') || 'Không có',
                phone: text(company, 'phone') || 'Không có',
                address: text(company, 'address') || 'Không có',
              }}
              fields={{
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                email: 'Email doanh nghiệp',
                phone: 'Số điện thoại doanh nghiệp',
                address: 'Địa chỉ doanh nghiệp',
                status: 'Trạng thái',
                foundedDate: 'Ngày thành lập',
                description: 'Giới thiệu',
                verifiedAt: 'Ngày duyệt',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (statuses[text(company, key)] ?? 'Chờ xác minh')
                  : key === 'verifiedAt'
                    ? date(company[key])
                    : key === 'foundedDate'
                      ? new Date(String(company[key])).toLocaleDateString('vi-VN')
                      : text(company, key) || 'Không có'
              }
            />
            {profile ? (
              <p className="mt-4">
                Ngành nghề:{' '}
                {rows(profile.industries)
                  .map((industry) => text(industry, 'name'))
                  .join(', ') || 'Không có'}
              </p>
            ) : null}
          </RecordPanel>
          {companyId && company.verifiedAt ? (
            <CompanyStatusPanel
              company={company}
              changedBy={text(resource.data ?? {}, 'statusChangedByAccountId')}
              onChanged={resource.reload}
            />
          ) : null}
          {resolvedCompanyId && company.verifiedAt ? (
            <CompanyOwnerContacts
              companyId={resolvedCompanyId}
              companyActive={text(company, 'status') === 'ACTIVE'}
            />
          ) : null}
          {registrationId ? (
            <RegistrationDetailPage
              key={registrationId}
              admin
              embedded
              registrationId={registrationId}
              onChanged={resource.reload}
            />
          ) : null}
          {profile ? (
            <RecordPanel title="Hiệp hội đã tham gia">
              {rows(resource.data?.memberships).length === 0 ? (
                <p>Chưa tham gia hiệp hội nào.</p>
              ) : (
                rows(resource.data?.memberships).map((member) => (
                  <div
                    key={text(member, 'membershipId')}
                    className="border-t border-border py-3 first:border-0"
                  >
                    <Link
                      className="text-primary underline"
                      to={`/admin/tenants/${text(member, 'tenantId')}`}
                    >
                      <EntityName kind="tenant" id={text(member, 'tenantId')} />
                    </Link>
                    <RecordFacts
                      value={member}
                      fields={{
                        status: 'Trạng thái hội viên',
                        startsAt: 'Bắt đầu',
                        endsAt: 'Kết thúc',
                        createdAt: 'Ngày gia nhập',
                      }}
                      renderValue={(key) =>
                        key === 'status'
                          ? (statuses[text(member, key)] ?? text(member, key))
                          : date(member[key])
                      }
                    />
                  </div>
                ))
              )}
            </RecordPanel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** Platform suspension of the company itself; owner accounts are locked separately on the account page. */
function CompanyStatusPanel({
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
      await apiRequest(`${COMPANY_API}/admin/companies/${companyId}/${action}`, {
        method: 'POST',
        body: { reason, version: Number(company.version ?? 0) },
        authenticated: true,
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

function CompanyOwnerContacts({
  companyId,
  companyActive,
}: {
  companyId: string;
  companyActive: boolean;
}) {
  const resource = useResource<Row[]>(`/iam/api/admin/companies/${companyId}/owners`);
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
