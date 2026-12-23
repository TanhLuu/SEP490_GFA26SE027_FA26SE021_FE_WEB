import { useCallback, useState, type FormEvent } from 'react';

import { PagedList, ResourceView } from './CommunityUi';

import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DataTable,
  DetailList,
  FormDialog,
  Panel,
  StatusBadge,
  TextAreaField,
  TextField,
  Timeline,
  type TimelineEntry,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import { eventApi } from '../api/eventApi';
import { communityErrorMessage } from '../model/communityErrors';
import type {
  EventFeePayment,
  EventFeeRefundHistoryEntry,
  EventFeeRefundRevokeRequest,
  EventRegistrationDto,
} from '../model/eventContracts';
import { EVENT_ERRORS, PAGE_SIZE } from '../model/eventLabels';

const SCOPE_NOTE =
  'BizConnect không hoàn tiền: hiệp hội tự chuyển trả phí cho doanh nghiệp, sau đó ghi nhận tại đây. Hệ thống chỉ lưu lại, không chuyển tiền và không kiểm chứng giao dịch.';

type PaidRow = EventRegistrationDto & { payment: NonNullable<EventRegistrationDto['payment']> };

/** Today in Vietnam as yyyy-MM-dd, the latest refund date the service accepts. */
function vietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

/**
 * Cancelled paid event: who paid, how much was collected and whether the association recorded the
 * refund it made outside BizConnect. Only the Association Admin records or withdraws a statement.
 */
export function EventFeeRefundPanel({
  tenantId,
  eventId,
  canRecord,
}: {
  tenantId: string;
  eventId: string;
  canRecord: boolean;
}) {
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState<PaidRow | null>(null);
  const [revoking, setRevoking] = useState<PaidRow | null>(null);
  const [viewing, setViewing] = useState<PaidRow | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.feeRefunds(tenantId, eventId, { page, pageSize: PAGE_SIZE }, signal),
    [tenantId, eventId, page],
  );
  const registrations = useAsyncResource(loader);
  return (
    <Panel title="Theo dõi hoàn phí" description={SCOPE_NOTE} flush>
      <ResourceView resource={registrations} errorCopy={EVENT_ERRORS}>
        {(data) => {
          // The service lists only collected fees, so every row carries its payment.
          const paid = data.items.filter((row): row is PaidRow => !!row.payment);
          return (
            <PagedList
              page={{ ...data, items: paid }}
              controlsBesideSummary
              loading={registrations.status === 'loading'}
              onPage={setPage}
              empty={{ icon: 'payments', title: 'Không có khoản phí đã thu cần hoàn' }}
            >
              {(items) => (
                <DataTable<PaidRow>
                  caption="Hoàn phí sự kiện"
                  rows={items}
                  rowKey={(row) => row.registrationId}
                  columns={[
                    {
                      header: 'Người tham dự',
                      cell: (row) => row.accountName ?? 'Chưa có tên người đăng ký',
                    },
                    {
                      header: 'Doanh nghiệp',
                      hideOnMobile: true,
                      cell: (row) => row.companyName ?? 'Không còn trong danh bạ',
                    },
                    {
                      header: 'Hóa đơn',
                      hideOnMobile: true,
                      cell: (row) => shortInvoiceCode(row.payment.invoiceNumber),
                    },
                    {
                      header: 'Đã thu',
                      align: 'right',
                      cell: (row) => `${formatMoney(row.payment.paidAmount) ?? '—'} đ`,
                    },
                    {
                      header: 'Hoàn phí',
                      cell: (row) => <RefundState payment={row.payment} />,
                    },
                    {
                      header: 'Thao tác',
                      align: 'right',
                      cell: (row) => (
                        <span className="flex flex-wrap justify-end gap-2">
                          <Button variant="ghost" onClick={() => setViewing(row)}>
                            Chi tiết
                          </Button>
                          {canRecord ? (
                            row.payment.refund ? (
                              <Button variant="ghost" onClick={() => setRevoking(row)}>
                                Bỏ ghi nhận
                              </Button>
                            ) : (
                              <Button variant="outline" onClick={() => setRecording(row)}>
                                Ghi nhận đã hoàn
                              </Button>
                            )
                          ) : null}
                        </span>
                      ),
                    },
                  ]}
                />
              )}
            </PagedList>
          );
        }}
      </ResourceView>
      {recording ? (
        <RecordRefundDialog
          row={recording}
          onClose={() => setRecording(null)}
          onSubmit={(body, signal) =>
            eventApi.recordRefund(tenantId, eventId, recording.registrationId, body, signal)
          }
          onDone={() => {
            setRecording(null);
            registrations.reload();
          }}
        />
      ) : null}
      {revoking ? (
        <RevokeRefundDialog
          row={revoking}
          onClose={() => setRevoking(null)}
          onSubmit={(body, signal) =>
            eventApi.revokeRefund(tenantId, eventId, revoking.registrationId, body, signal)
          }
          onStale={registrations.reload}
          onDone={() => {
            setRevoking(null);
            registrations.reload();
          }}
        />
      ) : null}
      {viewing ? (
        <RefundDetailDialog
          tenantId={tenantId}
          eventId={eventId}
          row={viewing}
          onClose={() => setViewing(null)}
        />
      ) : null}
    </Panel>
  );
}

const day = (value: string) => formatDate(value) ?? value;
const time = (value: string) => formatDateTime(value) ?? value;

function RefundState({ payment }: { payment: EventFeePayment }) {
  return payment.refund ? (
    <StatusBadge tone="success" label={`Đã hoàn ngày ${day(payment.refund.refundedOn)}`} />
  ) : (
    <StatusBadge tone="warning" label="Chưa ghi nhận hoàn" />
  );
}

/** Each statement becomes its recording and, once withdrawn, its withdrawal; newest first. */
function historyEntries(history: readonly EventFeeRefundHistoryEntry[]): TimelineEntry[] {
  return history
    .flatMap((entry) => [
      {
        at: entry.confirmedAt,
        entry: {
          id: `${entry.eventFeeRefundId}-recorded`,
          title: `Ghi nhận đã hoàn ngày ${day(entry.refundedOn)}`,
          meta: time(entry.confirmedAt),
          description: entry.note ? `Ghi chú: ${entry.note}` : undefined,
        },
      },
      ...(entry.revokedAt
        ? [
            {
              at: entry.revokedAt,
              entry: {
                id: `${entry.eventFeeRefundId}-revoked`,
                title: 'Bỏ ghi nhận',
                meta: time(entry.revokedAt),
                description: `Lý do: ${entry.revokeReason ?? '—'}`,
              },
            },
          ]
        : []),
    ])
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((item) => item.entry);
}

/** Read-only details of one collected fee: the current statement and every past change with its reason. */
function RefundDetailDialog({
  tenantId,
  eventId,
  row,
  onClose,
}: {
  tenantId: string;
  eventId: string;
  row: PaidRow;
  onClose: () => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.refundHistory(tenantId, eventId, row.registrationId, signal),
    [tenantId, eventId, row.registrationId],
  );
  const history = useAsyncResource(loader);
  const { payment } = row;
  return (
    <FormDialog
      open
      size="md"
      title="Chi tiết hoàn phí"
      description={row.companyName ?? row.accountName ?? 'Doanh nghiệp'}
      onClose={onClose}
    >
      <div className="flex flex-col gap-6">
        <DetailList
          items={[
            { label: 'Người tham dự', value: row.accountName ?? 'Chưa có tên người đăng ký' },
            { label: 'Hóa đơn', value: shortInvoiceCode(payment.invoiceNumber) },
            { label: 'Đã thu', value: `${formatMoney(payment.paidAmount) ?? '—'} đ` },
            { label: 'Trạng thái', value: <RefundState payment={payment} /> },
            ...(payment.refund
              ? [
                  { label: 'Ghi nhận lúc', value: time(payment.refund.confirmedAt) },
                  { label: 'Ghi chú', value: payment.refund.note, wide: true },
                ]
              : []),
          ]}
        />
        <section className="flex flex-col gap-3">
          <h3 className="text-body font-semibold text-fg">Lịch sử ghi nhận</h3>
          <ResourceView resource={history} errorCopy={EVENT_ERRORS}>
            {(entries) =>
              entries.length === 0 ? (
                <p className="text-body text-fg-secondary">Chưa có lần ghi nhận nào.</p>
              ) : (
                <Timeline label="Lịch sử ghi nhận hoàn phí" entries={historyEntries(entries)} />
              )
            }
          </ResourceView>
        </section>
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

function RecordRefundDialog({
  row,
  onClose,
  onSubmit,
  onDone,
}: {
  row: PaidRow;
  onClose: () => void;
  onSubmit: (
    body: { refundedOn: string; note: string | null },
    signal: AbortSignal,
  ) => Promise<unknown>;
  onDone: () => void;
}) {
  const today = vietnamToday();
  const [refundedOn, setRefundedOn] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitAction(
    (signal: AbortSignal, body: { refundedOn: string; note: string | null }) =>
      onSubmit(body, signal),
  );

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    setError(null);
    const outcome = await submit.run({ refundedOn, note: note.trim() || null });
    if (outcome.status === 'success') onDone();
    else if (outcome.status === 'error')
      setError(communityErrorMessage(outcome.error, EVENT_ERRORS));
  }

  return (
    <FormDialog
      open
      size="sm"
      title="Ghi nhận đã hoàn phí"
      description={`${row.companyName ?? row.accountName ?? 'Doanh nghiệp'} · ${formatMoney(row.payment.paidAmount) ?? '—'} đ`}
      busy={submit.pending}
      onClose={onClose}
    >
      <form className="flex flex-col gap-4" onSubmit={(formEvent) => void handleSubmit(formEvent)}>
        <Alert tone="info">
          BizConnect chỉ ghi nhận, không chuyển tiền. Số tiền ghi nhận là toàn bộ khoản đã thu.
          Doanh nghiệp được thông báo mỗi lần ghi nhận hoặc bỏ ghi nhận (kèm lý do).
        </Alert>
        <TextField
          label="Ngày hoàn"
          type="date"
          required
          max={today}
          value={refundedOn}
          onChange={(changeEvent) => setRefundedOn(changeEvent.target.value)}
        />
        <TextAreaField
          label="Mã giao dịch"
          required
          hint="Mã giao dịch ngân hàng của lần chuyển trả; doanh nghiệp dùng mã này để đối chiếu sao kê. Tối đa 500 ký tự."
          maxLength={500}
          rows={3}
          value={note}
          onChange={(changeEvent) => setNote(changeEvent.target.value)}
        />
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={submit.pending} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" loading={submit.pending} disabled={!refundedOn || !note.trim()}>
            Ghi nhận đã hoàn
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

function RevokeRefundDialog({
  row,
  onClose,
  onSubmit,
  onDone,
  onStale,
}: {
  row: PaidRow;
  onClose: () => void;
  onSubmit: (body: EventFeeRefundRevokeRequest, signal: AbortSignal) => Promise<unknown>;
  onDone: () => void;
  onStale: () => void;
}) {
  const refundId = row.payment.refund?.eventFeeRefundId;
  const [stale, setStale] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitAction((signal: AbortSignal, body: EventFeeRefundRevokeRequest) =>
    onSubmit(body, signal),
  );

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (stale || !refundId) return;
    setError(null);
    const outcome = await submit.run({ eventFeeRefundId: refundId, reason: reason.trim() });
    if (outcome.status === 'success') onDone();
    else if (outcome.status === 'error') {
      const failure = normalizeError(outcome.error);
      setError(communityErrorMessage(failure, EVENT_ERRORS));
      if (failure.code === 'EVENT_FEE_REFUND_CHANGED') {
        setStale(true);
        onStale();
      }
    }
  }

  return (
    <FormDialog
      open
      size="sm"
      title="Bỏ ghi nhận hoàn phí"
      description={`${row.companyName ?? row.accountName ?? 'Doanh nghiệp'} · ghi nhận cũ vẫn được lưu làm lịch sử.`}
      busy={submit.pending}
      onClose={onClose}
    >
      <form className="flex flex-col gap-4" onSubmit={(formEvent) => void handleSubmit(formEvent)}>
        <TextAreaField
          label="Lý do"
          required
          maxLength={500}
          rows={3}
          value={reason}
          onChange={(changeEvent) => setReason(changeEvent.target.value)}
        />
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={submit.pending} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="danger"
            loading={submit.pending}
            disabled={submit.pending || stale || !refundId || !reason.trim()}
          >
            Bỏ ghi nhận
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
