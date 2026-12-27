import { TableRow } from '@/shared/ui/TableRow';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { text } from '@/shared/types/records';
import { Alert, EmptyBlock, FormDialog, ReviewWait, Pagination } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import {
  FilterSelect,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  SearchInput,
  LIST_SCROLL,
  RowIconButton,
} from '@/shared/ui/ListToolbar';

import { adminCompanyApi } from '../api/companyApi';
import { verificationCounts } from '../model/verificationCounts';

import {
  formatDate,
  list,
  kindLabels,
  statusLabels,
  verificationFailureMessage,
} from '../model/verification';
import { CaseBadges, CaseSubject } from './VerificationCaseParts';
import { awaitsDecision } from '../model/verificationCase';
import { VerificationCaseReview } from './VerificationAdmin';

/** Filters that are not a status: what waits for the platform, what waits too long, what the company sends late. */
const QUEUE_FILTERS = ['REVIEW', 'REVIEW_OVERDUE', 'OWNER_OVERDUE'];

/** Platform queue of verification cases (those waiting for a decision by default). */
export function VerificationQueue() {
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState('');
  // Default: only what waits for a platform decision; drafts still being prepared stay out of the way.
  const [status, setStatus] = useState('REVIEW');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const selected = params.get('case');
  const query = useMemo(
    () => ({
      kind: kind || undefined,
      status: status && !QUEUE_FILTERS.includes(status) ? status : undefined,
      review: status === 'REVIEW' ? 'true' : undefined,
      reviewOverdue: status === 'REVIEW_OVERDUE' ? 'true' : undefined,
      overdue: status === 'OWNER_OVERDUE' ? 'true' : undefined,
      search: search.trim() || undefined,
      page,
      pageSize,
    }),
    [kind, status, search, page, pageSize],
  );
  const loader = useCallback(
    (signal: AbortSignal) => adminCompanyApi.cases(query, signal),
    [query],
  );
  const resource = useAsyncResource(loader, undefined, { keepPreviousData: true });
  const loading = resource.status === 'loading';
  const items = list(resource.data?.items);
  const counts = verificationCounts(items);
  const pending = counts.submitted;
  const [notice, setNotice] = useState('');
  const open = (caseId: string | null) =>
    setParams(caseId ? { tab: 'verification', case: caseId } : { tab: 'verification' });
  return (
    <div className="flex flex-col gap-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <ResourceFeedback
        loading={false}
        busy={false}
        error={resource.error ?? undefined}
        reload={resource.reload}
        message={verificationFailureMessage(resource.error?.code)}
      />
      <ListPanel label="Hồ sơ xác minh">
        <ListToolbar>
          <SearchInput
            label="Tìm doanh nghiệp"
            placeholder="Tên hoặc mã số thuế đầy đủ"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Loại hồ sơ"
            value={kind}
            options={[['', 'Tất cả'], ...Object.entries(kindLabels)]}
            onChange={(value) => {
              setKind(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Trạng thái"
            value={status}
            options={[
              ['REVIEW', 'Cần bạn duyệt'],
              ['REVIEW_OVERDUE', 'Quá hạn duyệt (trên 7 ngày)'],
              ['OWNER_OVERDUE', 'Doanh nghiệp quá hạn nộp'],
              ['', 'Tất cả đang mở'],
              ...Object.entries(statusLabels),
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
        </ListToolbar>
        <div
          className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5 text-[13.5px] text-fg-secondary"
          role="status"
        >
          <p>
            {resource.data ? (
              <>
                <strong className="font-semibold text-fg">{pending}</strong> hồ sơ chờ duyệt trong{' '}
                {items.length} hồ sơ trên trang này.
              </>
            ) : null}
          </p>
        </div>
        {resource.data && items.length === 0 && !resource.error ? (
          <div className="p-8">
            <EmptyBlock
              title={
                status === 'REVIEW' ? 'Không có hồ sơ nào chờ duyệt' : 'Không có hồ sơ phù hợp'
              }
              description={
                status === 'REVIEW'
                  ? 'Khi doanh nghiệp gửi yêu cầu thay đổi thông tin hoặc nộp lại hồ sơ xác minh, hồ sơ sẽ xuất hiện ở đây.'
                  : 'Hồ sơ mới sẽ xuất hiện khi doanh nghiệp gửi yêu cầu hoặc khi bạn yêu cầu xác minh lại.'
              }
            />
          </div>
        ) : (
          <div className={LIST_SCROLL} aria-busy={loading}>
            <table className="stack-table w-full min-w-[760px] border-collapse text-left">
              <caption className="sr-only">Hồ sơ xác minh doanh nghiệp</caption>
              <thead>
                <tr>
                  <th scope="col" className={LIST_TH}>
                    Doanh nghiệp
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Nội dung cần duyệt
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Trạng thái
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Gửi lúc
                  </th>
                  <th scope="col" className={LIST_TH}>
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <TableRow
                    key={text(item, 'caseId')}
                    onOpen={
                      loading || resource.error ? undefined : () => open(text(item, 'caseId'))
                    }
                  >
                    <td data-label="Doanh nghiệp" className={LIST_TD}>
                      <p className="font-semibold">{text(item, 'companyDisplayName')}</p>
                      <p className="text-xs text-fg-secondary">{text(item, 'companyLegalName')}</p>
                    </td>
                    <td data-label="Nội dung cần duyệt" className={LIST_TD}>
                      <CaseSubject item={item} />
                    </td>
                    <td data-label="Trạng thái" className={LIST_TD}>
                      <CaseBadges item={item} />
                    </td>
                    <td
                      data-label="Gửi lúc"
                      className={`${LIST_TD} whitespace-nowrap text-fg-secondary tabular-nums`}
                    >
                      {formatDate(item.submittedAt ?? item.updatedAt)}
                      {awaitsDecision(item) ? (
                        <ReviewWait submittedAt={text(item, 'submittedAt')} />
                      ) : null}
                    </td>
                    <td className={`${LIST_TD} py-1.5 text-right whitespace-nowrap`}>
                      <RowIconButton
                        icon="chevronRight"
                        label={`${awaitsDecision(item) ? 'Xem & duyệt' : 'Xem'} ${text(item, 'companyDisplayName')}`}
                        disabled={loading || !!resource.error}
                        onClick={() => open(text(item, 'caseId'))}
                      />
                    </td>
                  </TableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={page}
          totalPages={Math.ceil(Number(resource.data?.total ?? 0) / pageSize)}
          totalCount={Number(resource.data?.total ?? 0)}
          disabled={loading || !!resource.error}
          onPageChange={setPage}
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </ListPanel>
      {selected ? (
        <FormDialog open title="Xem xét hồ sơ xác minh" size="xl" onClose={() => open(null)}>
          <VerificationCaseReview
            key={selected}
            caseId={selected}
            onChanged={resource.reload}
            onDecided={(message) => {
              setNotice(message);
              open(null);
            }}
          />
        </FormDialog>
      ) : null}
    </div>
  );
}
