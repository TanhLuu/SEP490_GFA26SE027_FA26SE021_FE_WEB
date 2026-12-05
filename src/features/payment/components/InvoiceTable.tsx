import { Link } from 'react-router';
import { EntityName } from '@/features/directory';
import { invoiceStatus } from '@/features/platform';
import { text, type Row } from '@/shared/types/records';
import { DataTable, Icon, StatusBadge, type Column } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import {
  externalRefund,
  externalRefundLabel,
  remainingAmount,
  sourceLabel,
} from '../model/invoicePresentation';

/** Invoice list shared by the Association Admin and Super Admin pages: same columns, same data. */
export function InvoiceTable({
  invoices,
  detailHref,
  showPayee = false,
  evaluatedAt,
}: {
  invoices: readonly Row[];
  detailHref: (invoiceId: string) => string;
  /** Super Admin sees invoices of every association and of the platform, so the payee is named. */
  showPayee?: boolean;
  evaluatedAt?: string;
}) {
  const now = Date.parse(evaluatedAt ?? new Date().toISOString());
  const columns: Column<Row>[] = [
    {
      header: 'Hóa đơn',
      cell: (i) => (
        <div className="space-y-1 [overflow-wrap:normal]">
          <Link
            className="font-semibold text-primary hover:underline"
            to={detailHref(text(i, 'invoiceId'))}
          >
            {text(i, 'invoiceNumber')}
          </Link>
          <p className="text-caption text-fg-muted">{sourceLabel(text(i, 'sourceType'))}</p>
          {showPayee ? (
            <p className="text-caption text-fg-muted">
              Bên nhận:{' '}
              {i.payeeType === 'PLATFORM' ? (
                'Nền tảng BizConnect'
              ) : (
                <EntityName kind="tenant" id={text(i, 'tenantId')} />
              )}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Bên thanh toán',
      cell: (i) => (
        <EntityName
          kind={i.payerType === 'TENANT' ? 'tenant' : 'company'}
          id={text(i, 'payerId')}
          name={text(i, 'companyName') || undefined}
        />
      ),
    },
    {
      header: 'Tổng tiền',
      align: 'right',
      cell: (i) => (
        <div className="space-y-1 [overflow-wrap:normal]">
          <p className="font-semibold">{formatMoney(Number(i.totalAmount))}</p>
          {Number(i.paidAmount) > 0 ? (
            <p className="text-caption text-fg-muted">
              Đã nhận {formatMoney(Number(i.paidAmount))}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Phát hành',
      hideOnMobile: true,
      cell: (i) => formatDateTime(text(i, 'issuedAt')) ?? 'Chưa phát hành',
    },
    { header: 'Hạn thanh toán', cell: (i) => formatDateTime(text(i, 'dueAt')) ?? '—' },
    {
      header: 'Trạng thái',
      cell: (i) => {
        const refund = externalRefund(i);
        return (
          <span className="flex flex-col items-start gap-1">
            <StatusBadge
              {...(text(i, 'status') === 'ISSUED' &&
              remainingAmount(i) > 0 &&
              text(i, 'dueAt') &&
              Date.parse(text(i, 'dueAt')) < now
                ? { label: 'Quá hạn', tone: 'danger' as const }
                : invoiceStatus(text(i, 'status')))}
            />
            {refund ? (
              <StatusBadge tone="info" label={externalRefundLabel(refund, formatDate)} />
            ) : null}
          </span>
        );
      },
    },
    {
      header: '',
      align: 'right',
      cell: (i) => (
        <Link
          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
          to={detailHref(text(i, 'invoiceId'))}
          aria-label={`Xem hóa đơn ${text(i, 'invoiceNumber')}`}
          title="Xem hóa đơn"
        >
          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
        </Link>
      ),
    },
  ];
  return (
    <div className="invoice-table">
      <DataTable
        caption="Danh sách hóa đơn"
        columns={columns}
        rows={invoices}
        rowKey={(i) => text(i, 'invoiceId')}
        rowHref={(i) => detailHref(text(i, 'invoiceId'))}
      />
    </div>
  );
}
