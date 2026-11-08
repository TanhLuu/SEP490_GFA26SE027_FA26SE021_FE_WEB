import { useState } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Button, EmptyBlock, Icon, StatusBadge } from '@/shared/ui';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { adminCompanyApi } from '../api/companyApi';
import { date, statuses, statusTones } from '../model/adminCompanyLabels';

export function CompanyDirectory() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const query = {
    search: filters.search || null,
    status: filters.status || null,
    page,
    pageSize: 20,
  };
  const resource = useResource<Row>((signal) => adminCompanyApi.companies(query, signal), [query]);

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
