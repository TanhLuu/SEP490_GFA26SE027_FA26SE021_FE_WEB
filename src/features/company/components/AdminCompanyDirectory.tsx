import { TableRow } from '@/shared/ui/TableRow';
import { useState } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Button, EmptyBlock, Icon, StatusBadge, Pagination } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import {
  ClearFiltersButton,
  FilterSelect,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  SearchInput,
  LIST_SCROLL,
} from '@/shared/ui/ListToolbar';
import { adminCompanyApi } from '../api/companyApi';
import { date, statuses, statusTones } from '../model/adminCompanyLabels';

export function CompanyDirectory() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const query = {
    search: filters.search || null,
    status: filters.status || null,
    page,
    pageSize,
  };
  const resource = useResource<Row>((signal) => adminCompanyApi.companies(query, signal), [query]);

  const items = resource.data ? rows(resource.data.items) : [];
  const totalCount = Number(resource.data?.total ?? 0);

  const apply = (next: { search: string; status: string }) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <ResourceFeedback {...resource} />
      <ListPanel label="Danh sách doanh nghiệp">
        <form
          role="search"
          aria-label="Lọc doanh nghiệp"
          onSubmit={(event) => {
            event.preventDefault();
            apply({ search: search.trim(), status });
          }}
        >
          <ListToolbar>
            <SearchInput
              label="Tìm doanh nghiệp"
              placeholder="Tên doanh nghiệp hoặc mã số thuế"
              maxLength={255}
              value={search}
              onChange={setSearch}
            />
            <FilterSelect
              label="Trạng thái"
              value={status}
              options={[
                ['', 'Tất cả đã duyệt'],
                ...['ACTIVE', 'SUSPENDED'].map(
                  (value) => [value, statuses[value] ?? value] as const,
                ),
              ]}
              onChange={(value) => {
                setStatus(value);
                apply({ ...filters, status: value });
              }}
            />
            <Button type="submit" variant="outline">
              Tìm
            </Button>
            {filters.search || filters.status ? (
              <ClearFiltersButton
                onClick={() => {
                  setSearch('');
                  setStatus('');
                  apply({ search: '', status: '' });
                }}
              />
            ) : null}
          </ListToolbar>
        </form>

        {resource.data ? (
          <>
            {items.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="business"
                  title="Không tìm thấy doanh nghiệp"
                  description="Không có doanh nghiệp nào khớp với tìm kiếm hoặc bộ lọc đã chọn."
                />
              </div>
            ) : (
              <div className={LIST_SCROLL}>
                <table className="stack-table w-full min-w-[760px] border-collapse text-left">
                  <caption className="sr-only">Danh sách doanh nghiệp đã duyệt</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={LIST_TH}>
                        Doanh nghiệp
                      </th>
                      <th scope="col" className={LIST_TH}>
                        Mã số thuế
                      </th>
                      <th scope="col" className={LIST_TH}>
                        Trạng thái
                      </th>
                      <th scope="col" className={LIST_TH}>
                        Ngày duyệt
                      </th>
                      <th scope="col" className={`${LIST_TH} text-right`}>
                        Hiệp hội
                      </th>
                      <th scope="col" className={`${LIST_TH} w-14`}>
                        <span className="sr-only">Thao tác</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((company) => {
                      const cName =
                        text(company, 'displayName') ||
                        text(company, 'legalName') ||
                        'Chưa đặt tên';
                      const cStatus = text(company, 'status');
                      const cId = text(company, 'companyId');
                      const cTax = text(company, 'taxId');
                      const legal = text(company, 'legalName');
                      const memberships = Number(company.activeMemberships ?? 0);
                      const to = `/admin/companies/${encodeURIComponent(cId)}`;

                      return (
                        <TableRow key={cId} href={to}>
                          <td data-label="Doanh nghiệp" className={`${LIST_TD} min-w-60`}>
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                aria-hidden="true"
                                className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-[13px] font-bold text-primary"
                              >
                                {cName.charAt(0).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <Link
                                  to={to}
                                  title={cName}
                                  className="line-clamp-1 font-semibold text-fg hover:text-primary"
                                >
                                  {cName}
                                </Link>
                                {legal && legal !== cName ? (
                                  <p
                                    title={legal}
                                    className="line-clamp-1 text-xs text-fg-secondary"
                                  >
                                    {legal}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td
                            data-label="Mã số thuế"
                            className={`${LIST_TD} font-mono text-xs whitespace-nowrap text-fg-secondary`}
                          >
                            {cTax || '—'}
                          </td>
                          <td data-label="Trạng thái" className={`${LIST_TD} whitespace-nowrap`}>
                            <StatusBadge
                              label={statuses[cStatus] ?? 'Chưa xác định'}
                              tone={statusTones[cStatus] ?? 'neutral'}
                            />
                          </td>
                          <td
                            data-label="Ngày duyệt"
                            className={`${LIST_TD} whitespace-nowrap text-fg-secondary tabular-nums`}
                          >
                            {date(company.verifiedAt)}
                          </td>
                          <td
                            data-label="Hiệp hội"
                            className={`${LIST_TD} text-right tabular-nums`}
                          >
                            {memberships}
                          </td>
                          <td className={`${LIST_TD} py-1.5 text-right`}>
                            <Link
                              to={to}
                              aria-label={`Xem chi tiết ${cName}`}
                              title="Xem chi tiết"
                              className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                            >
                              <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                            </Link>
                          </td>
                        </TableRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              page={page}
              totalPages={Math.ceil(totalCount / pageSize)}
              totalCount={totalCount}
              disabled={resource.loading || !!resource.error}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </>
        ) : null}
      </ListPanel>
    </div>
  );
}
