import type { ReactNode } from 'react';
import { EntityName } from '@/features/directory';
import { invoiceStatus } from '@/features/platform';
import { rows, text, type Row } from '@/shared/types/records';
import { Alert, DetailList, Panel, StatusBadge, Timeline } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import { invoiceHistoryReason } from '../model/invoiceHistory';
import { invoiceBadge, sourceLabel } from '../model/invoicePresentation';
import { InvoicePaymentAttempts } from './InvoicePaymentAttempts';
import { InvoicePromotionSummary } from './InvoicePromotionSummary';

const actorLabel = (type: string) =>
  type === 'SYSTEM' ? 'Hệ thống' : type === 'PROVIDER' ? 'PayOS' : 'Người quản trị';

/** Invoice detail shared by the Association Admin and Super Admin pages: same sections, same data. */
export function InvoiceDetailSections({
  invoice,
  history,
  scopeType,
  scopeId,
  onSynchronized,
  children,
}: {
  invoice: Row;
  history: readonly unknown[];
  scopeType: 'TENANT' | 'PLATFORM';
  scopeId?: string;
  onSynchronized: () => void;
  /** Role-specific notices and actions shown under the totals. */
  children?: ReactNode;
}) {
  const changes = rows(history);
  return (
    <>
      <Panel
        title={`Hóa đơn ${shortInvoiceCode(text(invoice, 'invoiceNumber'))}`}
        actions={<StatusBadge {...invoiceBadge(invoice)} />}
      >
        <DetailList
          items={[
            {
              label: 'Bên thanh toán',
              value: (
                <EntityName
                  kind={invoice.payerType === 'COMPANY' ? 'company' : 'tenant'}
                  id={text(invoice, 'payerId')}
                />
              ),
            },
            {
              label: 'Bên nhận tiền',
              value:
                invoice.payeeType === 'PLATFORM' ? (
                  'Nền tảng BizConnect'
                ) : (
                  <EntityName kind="tenant" id={text(invoice, 'tenantId')} />
                ),
            },
            { label: 'Loại khoản thu', value: sourceLabel(text(invoice, 'sourceType')) },
            {
              label: 'Ngày phát hành',
              value: formatDateTime(text(invoice, 'issuedAt')) ?? 'Chưa phát hành',
            },
            { label: 'Hạn thanh toán', value: formatDateTime(text(invoice, 'dueAt')) ?? 'Chưa có' },
            {
              label: 'Thanh toán đủ lúc',
              value: formatDateTime(text(invoice, 'paidAt')) ?? 'Chưa thanh toán đủ',
            },
          ]}
        />
        <div className="grid gap-4 rounded-lg bg-subtle p-4 sm:grid-cols-2">
          {[
            ['Tổng tiền hóa đơn', Number(invoice.totalAmount)],
            ['Đã thanh toán', Number(invoice.paidAmount)],
          ].map(([label, amount]) => (
            <div key={String(label)}>
              <p className="text-caption text-fg-muted">{label}</p>
              <p className="mt-1 text-h3 font-semibold text-fg">{formatVnd(Number(amount))}</p>
            </div>
          ))}
        </div>
        <InvoicePromotionSummary invoice={invoice} />
        {invoice.status === 'VOID' ? (
          <Alert>Hóa đơn đã hủy, không cần thanh toán. Lịch sử thanh toán được giữ nguyên.</Alert>
        ) : null}
        {children}
      </Panel>
      <Panel title="Nội dung hóa đơn">
        <DetailList
          items={[
            { label: 'Nội dung', value: text(invoice, 'description') },
            { label: 'Thành tiền', value: formatVnd(Number(invoice.subtotal)) },
            { label: 'Mã hóa đơn đầy đủ', value: text(invoice, 'invoiceNumber') },
          ]}
        />
      </Panel>
      <InvoicePaymentAttempts
        invoiceId={text(invoice, 'invoiceId')}
        scopeType={scopeType}
        scopeId={scopeId}
        onSynchronized={onSynchronized}
      />
      <Panel title="Lịch sử hóa đơn">
        {changes.length ? (
          <Timeline
            label="Thay đổi trạng thái hóa đơn"
            entries={changes.map((h) => ({
              id: text(h, 'invoiceStatusHistoryId'),
              title: (
                <span>
                  {h.fromStatus && h.fromStatus !== h.toStatus
                    ? `${invoiceStatus(text(h, 'fromStatus')).label} → `
                    : ''}
                  {invoiceStatus(text(h, 'toStatus')).label}
                </span>
              ),
              meta: `${formatDateTime(text(h, 'changedAt')) ?? ''} · ${actorLabel(text(h, 'changedByType'))}`,
              description: invoiceHistoryReason(text(h, 'reason')) || undefined,
            }))}
          />
        ) : (
          <p className="text-fg-muted">Chưa có lịch sử thay đổi.</p>
        )}
      </Panel>
    </>
  );
}
