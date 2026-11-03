import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { RegistrationQueuePage, RegistrationDetailPage } from './RegistrationPages';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  EmptyBlock,
  Icon,
  PageHeader,
  StatusBadge,
  type StatusTone,
} from '@/shared/ui';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API } from '../model/companyContracts';
import { CompanyVerificationTab, VerificationQueue } from '../components/VerificationAdmin';
import { useVerificationCounts } from '../model/useVerificationCases';

const statuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Tạm ngưng',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_FEE: 'Chờ thanh toán',
  EXPIRED: 'Hết hạn',
  LEFT: 'Đã rời hiệp hội',
};

const statusTones: Record<string, StatusTone> = {
  ACTIVE: 'success',
  SUSPENDED: 'warning',
  DEACTIVATED: 'danger',
  PENDING_FEE: 'info',
  EXPIRED: 'neutral',
  LEFT: 'neutral',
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

const date = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

export function AdminCompaniesPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const registrations = tab === 'registrations';
  const verification = tab === 'verification';
  const registrationQueue = useResource<Row>(`${COMPANY_API}/admin/business-registrations`, {
    page: 1,
    pageSize: 1,
  });
  const registrationCount = Number(registrationQueue.data?.total ?? 0);
  const counts = useVerificationCounts();
  const pending = Number(counts.data?.submitted ?? 0) + Number(counts.data?.underReview ?? 0);
  return (
    <ManagementWorkspace
      category="Quản trị doanh nghiệp"
      icon="business"
      header={
        <>
          <PageHeader
            title="Quản lý Doanh nghiệp"
            description="Xét duyệt hồ sơ pháp lý và quản trị các doanh nghiệp đã xác minh trên nền tảng BizConnect."
          />
        </>
      }
      toolbar={
        <>
          <div
            role="tablist"
            aria-label="Phạm vi doanh nghiệp"
            className="flex border-b border-border gap-2"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
              );
              const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? tabs.length - 1
                    : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
            <button
              id="company-tab-verified"
              aria-controls="company-tab-panel"
              tabIndex={!registrations && !verification ? 0 : -1}
              role="tab"
              aria-selected={!registrations && !verification}
              onClick={() => setParams({})}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                !registrations && !verification
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="business" className="h-4 w-4" />
              <span>Doanh nghiệp đã duyệt</span>
            </button>
            <button
              id="company-tab-registrations"
              aria-controls="company-tab-panel"
              tabIndex={registrations ? 0 : -1}
              role="tab"
              aria-selected={registrations}
              onClick={() => setParams({ tab: 'registrations' })}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                registrations
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="document" className="h-4 w-4" />
              <span>Hồ sơ đăng ký chờ duyệt</span>
              {registrationCount > 0 ? (
                <span
                  className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold leading-none text-white"
                  aria-label={`${registrationCount} hồ sơ đăng ký chờ duyệt`}
                >
                  {registrationCount}
                </span>
              ) : null}
            </button>
            <button
              id="company-tab-verification"
              aria-controls="company-tab-panel"
              tabIndex={verification ? 0 : -1}
              role="tab"
              aria-selected={verification}
              onClick={() => setParams({ tab: 'verification' })}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                verification
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Hồ sơ xác minh</span>
              {pending > 0 ? (
                <span
                  className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white"
                  aria-label={`${pending} hồ sơ chờ duyệt`}
                >
                  {pending}
                </span>
              ) : null}
            </button>
          </div>
        </>
      }
      feedback={
        pending > 0 && !verification ? (
          <Alert
            tone="warning"
            title={`${pending} hồ sơ doanh nghiệp đang chờ bạn duyệt`}
            action={<Button onClick={() => setParams({ tab: 'verification' })}>Duyệt ngay</Button>}
          >
            Gồm yêu cầu thay đổi thông tin đã xác minh và hồ sơ xác minh lại doanh nghiệp đã nộp.
          </Alert>
        ) : null
      }
      toolbarLabel="Phạm vi quản lý"
    >
      <div
        id="company-tab-panel"
        role="tabpanel"
        aria-labelledby={`company-tab-${registrations ? 'registrations' : verification ? 'verification' : 'verified'}`}
      >
        {registrations ? (
          <RegistrationQueuePage />
        ) : verification ? (
          <VerificationQueue />
        ) : (
          <CompanyDirectory />
        )}
      </div>
    </ManagementWorkspace>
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

  const items = resource.data ? rows(resource.data.items) : [];
  const totalCount = Number(resource.data?.total ?? 0);

  return (
    <div className="sa-filter-results space-y-6">
      {/* Search & Filter Toolbar */}
      <div className="sa-filter-section rounded-xl border border-border bg-surface p-4 shadow-xs">
        <form
          className="flex flex-col md:flex-row items-stretch md:items-center gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setFilters({ search: search.trim(), status });
            setPage(1);
          }}
        >
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-fg-muted">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="text"
              className="w-full min-h-10 rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition-colors"
              placeholder="Tìm theo tên doanh nghiệp hoặc mã số thuế..."
              maxLength={255}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs"
              value={status}
                onChange={(event) => {
                  const value = event.target.value;
                  setStatus(value);
                  setFilters((current) => ({ ...current, status: value }));
                  setPage(1);
                }}
            >
              <option value="">Tất cả trạng thái</option>
              {['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].map((value) => (
                <option key={value} value={value}>
                  {statuses[value]}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="ghost"
              className="min-h-10"
              onClick={() => {
                setSearch('');
                setStatus('');
                setFilters({ search: '', status: '' });
                setPage(1);
              }}
            >
              Xóa bộ lọc
            </Button>
          </div>
        </form>
      </div>

      <ResourceFeedback {...resource} />

      {resource.data ? (
        <div className="sa-results-section rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Danh sách doanh nghiệp</h2>
            <span className="text-xs text-fg-muted font-medium">Tổng cộng: {totalCount}</span>
          </div>

          {items.length === 0 ? (
            <div className="p-8">
              <EmptyBlock
                icon="business"
                title="Không tìm thấy doanh nghiệp"
                description="Không có doanh nghiệp nào khớp với tiêu chí tìm kiếm hoặc bộ lọc đã chọn."
              />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[calc(100dvh-20rem)] overflow-y-auto relative rounded-b-xl">
              <table className="w-full text-left text-sm min-w-[700px]">
                <thead className="sticky top-0 z-10 bg-subtle/95 backdrop-blur-xs text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border shadow-xs">
                  <tr>
                    <th className="px-5 py-3.5 min-w-[240px]">Doanh nghiệp</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Mã số thuế</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Trạng thái</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Ngày duyệt</th>
                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Hiệp hội</th>
                    <th className="px-5 py-3.5 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((company) => {
                    const cName =
                      text(company, 'displayName') || text(company, 'legalName') || 'Chưa đặt tên';
                    const cInitial = cName.charAt(0).toUpperCase();
                    const cStatus = text(company, 'status');
                    const cId = text(company, 'companyId');
                    const cTax = text(company, 'taxId');
                    const memberships = Number(company.activeMemberships ?? 0);

                    return (
                      <tr key={cId} className="hover:bg-subtle/50 transition-colors">
                        <td className="px-5 py-4 min-w-[240px]">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-base">
                              {cInitial}
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/admin/companies/${encodeURIComponent(cId)}`}
                                title={cName}
                                className="font-semibold text-fg hover:text-primary transition-colors text-left break-words line-clamp-2 block w-full"
                              >
                                {cName}
                              </Link>
                              {text(company, 'displayName') &&
                              text(company, 'legalName') &&
                              text(company, 'displayName') !== text(company, 'legalName') ? (
                                <p
                                  title={text(company, 'legalName')}
                                  className="text-xs text-fg-muted text-left break-words line-clamp-1 mt-0.5"
                                >
                                  {text(company, 'legalName')}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="font-mono text-xs px-2 py-1 rounded bg-subtle border border-border text-fg font-medium">
                            {cTax || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <StatusBadge
                            label={statuses[cStatus] ?? 'Chưa xác định'}
                            tone={statusTones[cStatus] ?? 'neutral'}
                          />
                        </td>
                        <td className="px-4 py-4 text-fg-secondary text-xs whitespace-nowrap">
                          {date(company.verifiedAt)}
                        </td>
                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              memberships > 0
                                ? 'bg-primary/10 text-primary'
                                : 'bg-subtle text-fg-muted'
                            }`}
                          >
                            {memberships}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <Link
                            to={`/admin/companies/${encodeURIComponent(cId)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors whitespace-nowrap"
                            aria-label={`Xem chi tiết ${cName}`}
                          >
                            <span>Chi tiết</span>
                            <Icon name="arrowRight" className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-border">
            <PageControls
              page={page}
              total={totalCount}
              onPage={(value) => {
                setPage(value);
              }}
              disabled={resource.loading || !!resource.error}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminCompanyDetailPage() {
  const { companyId = '', id = '' } = useParams();
  const [detailSearch] = useSearchParams();
  const resource = useResource<Row>(
    companyId
      ? `${COMPANY_API}/admin/companies/${companyId}`
      : `${COMPANY_API}/admin/business-registrations/${id}`,
  );
  const profile = resource.data && companyId ? row(resource.data.profile) : null;
  const company = resource.data ? row(companyId ? profile?.company : resource.data.company) : null;
  const resolvedCompanyId = companyId || (company ? text(company, 'companyId') : '');
  const registrationId = companyId ? text(resource.data ?? {}, 'registrationId') : id;

  const displayName = company ? text(company, 'displayName') || text(company, 'legalName') : '';
  const status = company ? text(company, 'status') : '';
  const [detailTab, setDetailTab] = useState<
    'legal' | 'management' | 'associations' | 'verification'
  >(() => (detailSearch.get('tab') === 'associations' ? 'associations' : 'legal'));
  const scrolledRegistration = useRef('');
  useEffect(() => {
    if (
      detailTab !== 'associations' ||
      !registrationId ||
      detailSearch.get('tab') !== 'associations' ||
      scrolledRegistration.current === registrationId
    )
      return;
    const section = document.getElementById('registration');
    if (section) {
      section.scrollIntoView?.({ block: 'start' });
      scrolledRegistration.current = registrationId;
    }
  }, [detailTab, registrationId, detailSearch, resource.data]);

  return (
    <ManagementWorkspace
      className="sa-company-detail"
      category="Hồ sơ doanh nghiệp"
      icon="business"
      back={
        <>
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            <Link
              className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
              to={companyId ? '/admin/companies' : '/admin/companies?tab=registrations'}
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>{companyId ? 'Danh sách doanh nghiệp' : 'Hồ sơ đăng ký'}</span>
            </Link>
            <span>/</span>
            <span className="text-fg font-medium truncate max-w-md">
              {displayName || 'Chi tiết'}
            </span>
          </div>
        </>
      }
      header={
        <>
          <PageHeader
            title={displayName || 'Chi tiết doanh nghiệp'}
            description={
              company
                ? `Mã số thuế: ${text(company, 'taxId') || 'Chưa cập nhật'} · Quản lý bởi BizConnect Platform`
                : 'Đang tải thông tin doanh nghiệp...'
            }
            meta={
              company ? (
                <StatusBadge
                  label={statuses[status] ?? 'Chờ xác minh'}
                  tone={statusTones[status] ?? 'neutral'}
                />
              ) : undefined
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceFeedback {...resource} />
          {resource.error?.status === 404 ? (
            <Alert tone="warning">
              Doanh nghiệp không tồn tại hoặc chưa được duyệt vào hệ thống.
            </Alert>
          ) : null}
        </>
      }
    >
      {company ? (
        <div className="space-y-6">
          {/* Quick Metrics Bar */}
          <div className="sa-summary-cards grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Mã số thuế
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-fg">
                {text(company, 'taxId') || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Ngày duyệt
              </p>
              <p className="mt-1 text-sm font-semibold text-fg">{date(company.verifiedAt)}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Email liên hệ
              </p>
              <p className="mt-1 text-sm font-semibold text-fg truncate">
                {text(company, 'email') || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Số điện thoại
              </p>
              <p className="mt-1 text-sm font-semibold text-fg">{text(company, 'phone') || '—'}</p>
            </div>
          </div>

          {/* Company Detail Tabs Navigation */}
          <div className="flex border-b border-border gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'legal'}
              onClick={() => setDetailTab('legal')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'legal'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="document" className="h-4 w-4" />
              <span>Hồ sơ pháp lý & Ngành nghề</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'management'}
              onClick={() => setDetailTab('management')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'management'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Quản trị & Tài khoản</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'associations'}
              onClick={() => setDetailTab('associations')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'associations'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="association" className="h-4 w-4" />
              <span>Hiệp hội tham gia & Đăng ký</span>
            </button>
            {companyId ? (
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'verification'}
                onClick={() => setDetailTab('verification')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                  detailTab === 'verification'
                    ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
                }`}
              >
                <Icon name="shield" className="h-4 w-4" />
                <span>Xác minh & lịch sử</span>
              </button>
            ) : null}
          </div>

          {/* Tab 1: Legal Profile & Industries */}
          {detailTab === 'legal' && (
            <div className="space-y-4">
              <RecordPanel title="Thông tin pháp lý & Hồ sơ">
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
                          ? new Date(String(company[key])).toLocaleDateString('vi-VN', {
                              timeZone: 'Asia/Ho_Chi_Minh',
                            })
                          : text(company, key) || 'Không có'
                  }
                />

                {profile ? (
                  <div className="mt-5 pt-4 border-t border-border">
                    <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
                      Ngành nghề hoạt động
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {rows(profile.industries).length === 0 ? (
                        <span className="text-sm text-fg-secondary">
                          Chưa phân loại ngành nghề.
                        </span>
                      ) : (
                        rows(profile.industries).map((industry) => (
                          <span
                            key={text(industry, 'industryId') || text(industry, 'code')}
                            className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                          >
                            {text(industry, 'name')}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </RecordPanel>
              <div className="flex justify-end">
                <Button onClick={() => setDetailTab('management')}>
                  Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Tab 2: Management & Owner Accounts */}
          {detailTab === 'management' && (
            <div className="space-y-4">
              <div className="management-editor-columns">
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
                ) : (
                  <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-fg-muted">
                    Doanh nghiệp chưa hoàn tất xác minh để thiết lập tài khoản quản trị.
                  </div>
                )}
              </div>
              {company.verifiedAt ? (
                <div className="flex justify-end">
                  <Button onClick={() => setDetailTab('associations')}>
                    Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}

          {detailTab === 'verification' && companyId ? (
            <CompanyVerificationTab
              companyId={companyId}
              verified={!!company.verifiedAt}
              onDecided={resource.reload}
            />
          ) : null}

          {/* Tab 3: Joined Tenants & Registration */}
          {detailTab === 'associations' && (
            <div className="space-y-4">
              <div className="management-editor-columns">
                {profile ? (
                  <RecordPanel title="Hiệp hội đã tham gia">
                    {rows(resource.data?.memberships).length === 0 ? (
                      <p className="text-sm text-fg-muted py-2">
                        Doanh nghiệp chưa tham gia hiệp hội nào trên nền tảng.
                      </p>
                    ) : (
                      <div className="divide-y divide-border">
                        {rows(resource.data?.memberships).map((member) => (
                          <div
                            key={text(member, 'membershipId')}
                            className="py-4 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <Link
                                className="font-semibold text-primary hover:underline flex items-center gap-1.5"
                                to={`/admin/tenants/${text(member, 'tenantId')}`}
                              >
                                <Icon name="association" className="h-4 w-4 text-fg-muted" />
                                <EntityName kind="tenant" id={text(member, 'tenantId')} />
                              </Link>
                              <span className="text-xs px-2.5 py-1 rounded-full bg-subtle text-fg font-medium">
                                {statuses[text(member, 'status')] ?? text(member, 'status')}
                              </span>
                            </div>
                            <RecordFacts
                              value={member}
                              fields={{
                                startsAt: 'Bắt đầu',
                                endsAt: 'Kết thúc',
                                createdAt: 'Ngày gia nhập',
                              }}
                              renderValue={(key) => date(member[key])}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </RecordPanel>
                ) : null}

                {registrationId ? (
                  <div id="registration" className="scroll-mt-6">
                    <RegistrationDetailPage
                      key={registrationId}
                      admin
                      embedded
                      registrationId={registrationId}
                      onChanged={resource.reload}
                    />
                  </div>
                ) : null}
              </div>
              {company.verifiedAt && companyId ? (
                <div className="flex justify-end">
                  <Button onClick={() => setDetailTab('verification')}>
                    Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </ManagementWorkspace>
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
