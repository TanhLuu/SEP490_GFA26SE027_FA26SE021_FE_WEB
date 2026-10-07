import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import type { AssociationRegistrationListItem } from '../model/contracts';
import { REGISTRATION_STATUSES, registrationStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';

const PAGE_SIZE = 20;

interface Filters {
  status: string;
  submittedFrom: string;
  submittedTo: string;
}

const EMPTY_FILTERS: Filters = { status: '', submittedFrom: '', submittedTo: '' };

/** Date input (local day) → ISO instant at the start/end of that day. */
function dayBoundary(value: string, end: boolean): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T${end ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** `/admin/association-registrations`: server-filtered, server-paged review queue. */
export function RegistrationQueuePage() {
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminRegistrations(
        {
          page,
          pageSize: PAGE_SIZE,
          status: filters.status || undefined,
          submittedFrom: dayBoundary(filters.submittedFrom, false),
          submittedTo: dayBoundary(filters.submittedTo, true),
        },
        signal,
      ),
    [filters, page],
  );
  const queue = useAsyncResource(loader);
  const filtered =
    filters.status !== '' || filters.submittedFrom !== '' || filters.submittedTo !== '';

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters(draft);
  }

  function reset() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Hồ sơ đăng ký hiệp hội"
        description="Xét duyệt hồ sơ hiệp hội muốn tham gia BizConnect. Phê duyệt sẽ tạo hiệp hội ở trạng thái chờ thanh toán kỳ đầu."
      />
      <Panel>
        <form
          noValidate
          onSubmit={apply}
          className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end"
        >
          <SelectField
            label="Trạng thái"
            name="status"
            placeholder="Tất cả trạng thái"
            options={REGISTRATION_STATUSES.map((value) => ({
              value,
              label: registrationStatus(value).label,
            }))}
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value })}
          />
          <TextField
            label="Nộp từ ngày"
            name="submittedFrom"
            type="date"
            value={draft.submittedFrom}
            onChange={(event) => setDraft({ ...draft, submittedFrom: event.target.value })}
          />
          <TextField
            label="Nộp đến ngày"
            name="submittedTo"
            type="date"
            value={draft.submittedTo}
            onChange={(event) => setDraft({ ...draft, submittedTo: event.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit">Lọc</Button>
            {filtered ? (
              <Button variant="outline" onClick={reset}>
                Đặt lại
              </Button>
            ) : null}
          </div>
        </form>
      </Panel>
      <Panel title="Danh sách hồ sơ" flush>
        {queue.status === 'error' && !queue.data ? (
          <ErrorBlock
            error={queue.error}
            message={platformErrorMessage(queue.error)}
            onRetry={queue.reload}
          />
        ) : !queue.data ? (
          <LoadingBlock label="Đang tải hồ sơ…" />
        ) : queue.data.items.length === 0 ? (
          <EmptyBlock
            icon="association"
            title={filtered ? 'Không có hồ sơ khớp bộ lọc' : 'Chưa có hồ sơ đăng ký nào'}
            description={
              filtered
                ? 'Thử đổi trạng thái hoặc khoảng thời gian nộp.'
                : 'Hồ sơ sẽ xuất hiện tại đây khi người dùng gửi đăng ký hiệp hội.'
            }
            action={
              filtered ? (
                <Button variant="outline" onClick={reset}>
                  Đặt lại bộ lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable<AssociationRegistrationListItem>
              caption="Hồ sơ đăng ký hiệp hội"
              rows={queue.data.items}
              rowKey={(row) => row.associationRegistrationId}
              columns={[
                {
                  header: 'Hiệp hội',
                  cell: (row) => (
                    <Link
                      to={platformPaths.registration(row.associationRegistrationId)}
                      className="font-semibold text-primary hover:underline"
                    >
                      {row.legalName}
                    </Link>
                  ),
                },
                {
                  header: 'Gói đăng ký',
                  hideOnMobile: true,
                  cell: (row) =>
                    row.requestedPlanVersion
                      ? `${row.requestedPlanVersion.planName} · v${row.requestedPlanVersion.versionNo}`
                      : '—',
                },
                {
                  header: 'Ngày nộp',
                  hideOnMobile: true,
                  cell: (row) => formatDateTime(row.submittedAt) ?? '—',
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...registrationStatus(row.status)} />,
                },
              ]}
            />
            <Pagination
              page={queue.data.page}
              totalPages={queue.data.totalPages}
              totalCount={queue.data.totalCount}
              disabled={queue.status === 'loading'}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
    </div>
  );
}
