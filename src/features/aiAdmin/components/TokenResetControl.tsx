import { useState } from 'react';
import { Alert, Button, ConfirmDialog, SelectField } from '@/shared/ui';
import { normalizeError } from '@/core/errors';
import { aiApi, aiError, type TokenResetKind } from '../model/contracts';

export function TokenResetControl({
  tenantId,
  tenantName,
  kind,
  onReset,
}: {
  tenantId?: string;
  tenantName?: string;
  kind?: TokenResetKind;
  onReset: () => void;
}) {
  const [requestId, setRequestId] = useState<string | null>(null);
  const [period, setPeriod] = useState<TokenResetKind>(kind ?? 'DAILY');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const label = tenantId
    ? `Đặt lại token ${kind === 'MONTHLY' ? 'tháng' : 'ngày'}`
    : 'Đặt lại token tất cả hiệp hội';

  async function reset() {
    if (!requestId || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await aiApi.resetTokens(tenantId, period, requestId);
      setRequestId(null);
      setSuccess(
        `Đã đặt lại token ${period === 'DAILY' ? 'ngày' : period === 'MONTHLY' ? 'tháng' : 'ngày và tháng'}${tenantId ? '' : ` cho ${result.affectedTenants} hiệp hội có dữ liệu trong kỳ`}.`,
      );
      onReset();
    } catch (failure) {
      // Retain the same operation ID on an uncertain failure: a retry cannot reset twice.
      setError(aiError(normalizeError(failure)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        onClick={() => {
          setRequestId(crypto.randomUUID());
          setPeriod(kind ?? 'DAILY');
          setError('');
          setSuccess('');
        }}
      >
        {label}
      </Button>
      {success ? <Alert tone="success">{success}</Alert> : null}
      <ConfirmDialog
        open={requestId !== null}
        title={label}
        confirmLabel="Xác nhận đặt lại"
        busy={busy}
        onConfirm={() => void reset()}
        onCancel={() => setRequestId(null)}
        description={
          tenantId
            ? `Áp dụng cho ${tenantName ?? 'hiệp hội này'}.`
            : 'Áp dụng cho tất cả hiệp hội, không phụ thuộc bộ lọc hay trang đang xem.'
        }
      >
        {!kind ? (
          <SelectField
            label="Chu kỳ cần đặt lại"
            value={period}
            disabled={busy}
            onChange={(event) => {
              setPeriod(event.target.value as TokenResetKind);
              setRequestId(crypto.randomUUID());
              setError('');
            }}
            options={[
              { value: 'DAILY', label: 'Ngày hiện tại' },
              { value: 'MONTHLY', label: 'Tháng hiện tại' },
              { value: 'BOTH', label: 'Cả ngày và tháng hiện tại' },
            ]}
          />
        ) : null}
        <p className="text-body text-fg-secondary">
          Đưa số token đã dùng của chu kỳ đã chọn về 0. Hạn mức gói, lịch sử sử dụng và chu kỳ còn
          lại được giữ nguyên. Các lượt AI đang xử lý vẫn giữ token và được tính khi hoàn tất.
        </p>
        {period !== 'BOTH' ? (
          <Alert tone="info">
            {period === 'DAILY'
              ? 'Token tháng không thay đổi. Nếu tháng đã hết hạn mức, đặt lại ngày sẽ chưa mở lại được AI.'
              : 'Token ngày không thay đổi. Nếu ngày đã hết hạn mức, đặt lại tháng sẽ chưa mở lại được AI.'}
          </Alert>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </ConfirmDialog>
    </div>
  );
}
