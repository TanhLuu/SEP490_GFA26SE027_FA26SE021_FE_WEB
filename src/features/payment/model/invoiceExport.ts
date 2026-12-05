import { invoiceStatus } from '@/features/platform';
import { rows, text, type Row } from '@/shared/types/records';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { buildXlsx } from '@/shared/utils/xlsxWorkbook';
import { invoiceApi, type BillingQuery } from '../api/paymentApi';
import {
  externalRefund,
  externalRefundLabel,
  remainingAmount,
  sourceLabel,
} from './invoicePresentation';

/** Billing pages are read 100 invoices at a time; an export stops at this many rows. */
export const INVOICE_EXPORT_LIMIT = 10_000;
const PAGE_SIZE = 100;

export class InvoiceExportTooLarge extends Error {
  constructor(readonly total: number) {
    super('INVOICE_EXPORT_TOO_LARGE');
  }
}

/** Status as the list shows it: an issued, unpaid invoice past its due date reads "Quá hạn". */
export function invoiceStatusLabel(invoice: Row, now: number) {
  const due = text(invoice, 'dueAt');
  return text(invoice, 'status') === 'ISSUED' &&
    remainingAmount(invoice) > 0 &&
    due &&
    Date.parse(due) < now
    ? 'Quá hạn'
    : invoiceStatus(text(invoice, 'status')).label;
}

/**
 * Every invoice matching the list's current filters, as an Excel workbook. Company names come from the caller
 * (the directory resolver); an unknown payer keeps its identifier so no row is silently unnamed.
 */
export async function exportInvoices({
  query,
  title,
  filters,
  companyName,
  signal,
}: {
  query: BillingQuery;
  title: string;
  filters: readonly (readonly [label: string, value: string])[];
  companyName: (companyId: string) => Promise<string | null>;
  signal?: AbortSignal;
}): Promise<Blob> {
  const invoices: Row[] = [];
  for (let page = 1; ; page++) {
    const result = await invoiceApi.search({ ...query, page, pageSize: PAGE_SIZE }, signal);
    const total = Number(result.total ?? 0);
    if (total > INVOICE_EXPORT_LIMIT) throw new InvoiceExportTooLarge(total);
    const items = rows(result.items);
    invoices.push(...items);
    if (items.length < PAGE_SIZE || invoices.length >= total) break;
  }
  const payers = [...new Set(invoices.map((invoice) => text(invoice, 'payerId')).filter(Boolean))];
  const names = new Map(
    await Promise.all(
      payers.map(async (id) => [id, (await companyName(id).catch(() => null)) ?? id] as const),
    ),
  );
  const now = Date.now();
  return buildXlsx({
    name: 'Hóa đơn thu phí',
    heading: [
      [title],
      ['Thời điểm xuất', formatDateTime(new Date(now).toISOString()) ?? ''],
      ...filters,
      ['Số hóa đơn', String(invoices.length)],
    ],
    columns: [
      'Số hóa đơn',
      'Loại khoản thu',
      'Nội dung',
      'Doanh nghiệp',
      'Tổng tiền (VND)',
      'Đã nhận (VND)',
      'Còn phải thu (VND)',
      'Trạng thái',
      'Phát hành',
      'Hạn thanh toán',
      'Ngày thanh toán',
      'Hoàn phí ngoài hệ thống',
    ],
    rows: invoices.map((invoice) => [
      text(invoice, 'invoiceNumber'),
      sourceLabel(text(invoice, 'sourceType')),
      text(invoice, 'description'),
      names.get(text(invoice, 'payerId')) ?? text(invoice, 'payerId'),
      Number(invoice.totalAmount ?? 0),
      Number(invoice.paidAmount ?? 0),
      remainingAmount(invoice),
      invoiceStatusLabel(invoice, now),
      formatDateTime(text(invoice, 'issuedAt')) ?? 'Chưa phát hành',
      formatDateTime(text(invoice, 'dueAt')) ?? '',
      formatDateTime(text(invoice, 'paidAt')) ?? '',
      refundText(invoice),
    ]),
  });
}

/** "Đã hoàn ngoài hệ thống ngày … (ghi chú)" when the association recorded an external refund. */
function refundText(invoice: Row): string {
  const refund = externalRefund(invoice);
  if (!refund) return '';
  const label = externalRefundLabel(refund, formatDate);
  return refund.note ? `${label} (${refund.note})` : label;
}
