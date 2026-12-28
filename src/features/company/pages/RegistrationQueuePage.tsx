import { TableRow } from '@/shared/ui/TableRow';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';

import { Link } from 'react-router';

import { useDebounce } from '@/shared/hooks/useDebounce';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  EmptyBlock,
  Icon,
  ReviewWait,
  StatusBadge,
  type StatusTone,
  Pagination,
} from '@/shared/ui';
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

import { registrationApi } from '../api/companyApi';

/** Not a status: submitted registrations the platform has kept waiting for more than 7 days. */
const REVIEW_OVERDUE = 'REVIEW_OVERDUE';

const queueStatusTones: Record<string, StatusTone> = {
  NEED_MORE_INFO: 'warning',
  SUBMITTED: 'info',
  APPROVED: 'success',
};

export function RegistrationQueuePage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const term = useDebounce(search.trim());
  const resource = useResource<Row>(
    (signal) =>
      registrationApi.queue(
        {
          page,
          pageSize,
          status: status === REVIEW_OVERDUE ? null : status || null,
          reviewOverdue: status === REVIEW_OVERDUE ? 'true' : null,
          search: term || null,
        },
        signal,
      ),
    [page, pageSize, status, term],
  );

  const items = resource.data ? rows(resource.data.items) : [];
  const total = Number(resource.data?.total ?? 0);

  return (
    <div className="flex flex-col gap-4">
      <ResourceFeedback {...resource} />
      <ListPanel label="Hồ sơ đăng ký chờ xử lý">
        <ListToolbar>
          <SearchInput
            label="Tìm hồ sơ đăng ký"
            placeholder="Mã số thuế hoặc tên doanh nghiệp"
            value={search}
            maxLength={255}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Trạng thái hồ sơ"
            value={status}
            options={[
              ['', term ? 'Mọi trạng thái' : 'Tất cả hồ sơ chờ xử lý'],
              [REVIEW_OVERDUE, 'Quá hạn duyệt (trên 7 ngày)'],
              ...['SUBMITTED', 'NEED_MORE_INFO', 'DRAFT', 'APPROVED', 'CANCELLED'].map(
                (value) => [value, registrationStatusLabels[value] ?? value] as const,
              ),
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {status || search ? (
            <ClearFiltersButton
              onClick={() => {
                setStatus('');
                setSearch('');
                setPage(1);
              }}
            />
          ) : null}
          <span className="ml-auto text-[13.5px] text-fg-secondary">
            <strong className="font-semibold text-fg">{total}</strong> hồ sơ
          </span>
        </ListToolbar>

        {resource.data ? (
          <>
            {items.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="document"
                  title={
                    term || status ? 'Không tìm thấy hồ sơ phù hợp' : 'Không có hồ sơ chờ xử lý'
                  }
                  description={
                    term
                      ? 'Vui lòng nhập đủ mã số thuế hoặc một phần tên doanh nghiệp.'
                      : 'Không có hồ sơ đã gửi hoặc cần bổ sung theo bộ lọc hiện tại.'
                  }
                />
              </div>
            ) : (
              <div className={LIST_SCROLL}>
                <table className="stack-table w-full min-w-[700px] border-collapse text-left">
                  <caption className="sr-only">Hồ sơ đăng ký doanh nghiệp chờ xử lý</caption>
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
                        Ngày gửi
                      </th>
                      <th scope="col" className={`${LIST_TH} w-14`}>
                        <span className="sr-only">Thao tác</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((r) => {
                      const rName =
                        text(r, 'displayName') || text(r, 'legalName') || 'Hồ sơ doanh nghiệp';
                      const rTax = text(r, 'taxId');
                      const rStatus = text(r, 'status');
                      const rId = text(r, 'registrationId');
                      const legal = text(r, 'legalName');
                      const to = `/admin/companies/registrations/${encodeURIComponent(rId)}`;

                      return (
                        <TableRow key={rId} href={to}>
                          <td data-label="Doanh nghiệp" className={`${LIST_TD} min-w-60`}>
                            <Link
                              to={to}
                              title={rName}
                              className="line-clamp-1 font-semibold text-fg hover:text-primary"
                            >
                              {rName}
                            </Link>
                            {legal && legal !== rName ? (
                              <p title={legal} className="line-clamp-1 text-xs text-fg-secondary">
                                {legal}
                              </p>
                            ) : null}
                          </td>
                          <td
                            data-label="Mã số thuế"
                            className={`${LIST_TD} font-mono text-xs whitespace-nowrap text-fg-secondary`}
                          >
                            {rTax || '—'}
                          </td>
                          <td data-label="Trạng thái" className={`${LIST_TD} whitespace-nowrap`}>
                            <StatusBadge
                              label={registrationStatusLabels[rStatus] ?? 'Chưa xác định'}
                              tone={queueStatusTones[rStatus] ?? 'neutral'}
                            />
                          </td>
                          <td
                            data-label="Ngày gửi"
                            className={`${LIST_TD} whitespace-nowrap text-fg-secondary tabular-nums`}
                          >
                            {/* The wait counts from the latest submission, not the first one. */}
                            {registrationDate(r.lastSubmittedAt ?? r.submittedAt)}
                            {rStatus === 'SUBMITTED' ? (
                              <ReviewWait submittedAt={text(r, 'lastSubmittedAt')} />
                            ) : null}
                          </td>
                          <td className={`${LIST_TD} py-1.5 text-right`}>
                            <Link
                              to={to}
                              aria-label={`Xem xét hồ sơ ${rName}`}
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
              totalPages={Math.ceil(total / pageSize)}
              totalCount={total}
              disabled={resource.loading || resource.busy}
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
