import { useState } from 'react';
import type { EventObligation, RefundObligation } from '@/features/community';
import { Alert, ConfirmDialog, TextAreaField, TextField } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import { oneLine } from '../model/tenantLifecycle';

interface DialogProps<T> {
  error: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (value: T) => void;
}

const lengthBetween = (value: string, min: number, max: number) => {
  const length = oneLine(value).length;
  return length >= min && length <= max;
};

/** Marks money as handled outside BizConnect; the note is the only record of how. */
export function SettleNoteDialog({
  title,
  description,
  error,
  busy,
  onCancel,
  onConfirm,
}: DialogProps<string> & { title: string; description: string }) {
  const [note, setNote] = useState('');
  return (
    <ConfirmDialog
      open
      title={title}
      description={description}
      confirmLabel="Đánh dấu đã xử lý"
      confirmVariant="primary"
      confirmDisabled={!lengthBetween(note, 5, 500)}
      busy={busy}
      onCancel={onCancel}
      onConfirm={() => onConfirm(oneLine(note))}
    >
      <TextAreaField
        label="Ghi chú xử lý"
        required
        rows={3}
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        hint="Từ 5 đến 500 ký tự. Ghi cách xử lý và mã giao dịch nếu có."
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </ConfirmDialog>
  );
}

export function CancelEventDialog({
  event,
  error,
  busy,
  onCancel,
  onConfirm,
}: DialogProps<string> & { event: EventObligation }) {
  const [reason, setReason] = useState('');
  return (
    <ConfirmDialog
      open
      title={`Hủy sự kiện “${event.title}” thay hiệp hội?`}
      description="Mọi đăng ký bị hủy và người đăng ký được thông báo. Khoản phí đã thu nằm ở tài khoản của hiệp hội; sau khi hủy cần ghi nhận hoàn phí (hiệp hội tự chuyển khoản bên ngoài)."
      confirmLabel="Hủy sự kiện"
      confirmDisabled={!lengthBetween(reason, 5, 300)}
      busy={busy}
      onCancel={onCancel}
      onConfirm={() => onConfirm(oneLine(reason))}
    >
      <TextAreaField
        label="Lý do"
        required
        rows={3}
        maxLength={300}
        value={reason}
        onChange={(change) => setReason(change.target.value)}
        hint="Từ 5 đến 300 ký tự. Hiệp hội và người đăng ký nhận được lý do này."
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </ConfirmDialog>
  );
}

/** Today in Vietnam as yyyy-MM-dd, the latest refund date the service accepts. */
const vietnamToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export function RecordRefundForAssociationDialog({
  refund,
  error,
  busy,
  onCancel,
  onConfirm,
}: DialogProps<{ refundedOn: string; reference: string; reason: string }> & {
  refund: RefundObligation;
}) {
  const today = vietnamToday();
  const [refundedOn, setRefundedOn] = useState(today);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  return (
    <ConfirmDialog
      open
      title="Ghi nhận hoàn phí thay hiệp hội?"
      description={`${refund.companyName ?? 'Doanh nghiệp'} · ${formatMoney(refund.paidAmount) ?? '—'} đ · ${shortInvoiceCode(refund.invoiceNumber)}. BizConnect chỉ ghi nhận, không chuyển tiền. Chỉ ghi nhận khi đã có bằng chứng tiền được trả cho doanh nghiệp.`}
      confirmLabel="Ghi nhận đã hoàn"
      confirmVariant="primary"
      confirmDisabled={!refundedOn || !reference.trim() || !lengthBetween(reason, 5, 300)}
      busy={busy}
      onCancel={onCancel}
      onConfirm={() =>
        onConfirm({ refundedOn, reference: reference.trim(), reason: oneLine(reason) })
      }
    >
      <TextField
        label="Ngày hoàn"
        type="date"
        required
        max={today}
        value={refundedOn}
        onChange={(event) => setRefundedOn(event.target.value)}
      />
      <TextField
        label="Mã giao dịch ngân hàng"
        required
        maxLength={100}
        value={reference}
        onChange={(event) => setReference(event.target.value)}
      />
      <TextAreaField
        label="Lý do ghi nhận thay"
        required
        rows={2}
        maxLength={300}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        hint="Từ 5 đến 300 ký tự."
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </ConfirmDialog>
  );
}
