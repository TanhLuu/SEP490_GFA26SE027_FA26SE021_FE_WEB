import { useState } from 'react';
import { apiRequest } from '@/core/api';
import { normalizeError, type AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button } from '@/shared/ui';
import { DataForm, Facts, Panel, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { BILLING, PLATFORM_SELECTOR, financeError } from '../model/financeContracts';
export function DeliveryRecoveryPage() {
  const [target, setTarget] = useState<{ type: string; id: string }>();
  const [error, setError] = useState<AppError | null>(null);
  const [result, setResult] = useState(false);
  const action = useSubmitAction((signal, type: string, id: string) =>
    apiRequest<undefined>(`${BILLING}/operations/${type}/${id}/retry`, {
      method: 'POST',
      query: PLATFORM_SELECTOR,
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Khôi phục sự kiện Billing</h1>
      <Alert>
        Backend chưa có public API liệt kê hoặc xem payload inbox/outbox. Chỉ nhập Event ID đã được
        xác minh từ công cụ vận hành. Retry đặt lại trạng thái chờ; không xác nhận sự kiện đã được
        giao hoặc xử lý.
      </Alert>
      <Panel title="Chọn sự kiện">
        <DataForm
          fields={[
            {
              key: 'type',
              label: 'Loại sự kiện',
              required: true,
              options: { outbox: 'Outbox', inbox: 'Inbox' },
            },
            { key: 'id', label: 'Event ID', kind: 'guid', required: true },
          ]}
          busy={action.pending}
          label="Xem lại thao tác"
          onSave={async (v) => {
            setTarget({ type: String(v.type), id: String(v.id) });
            setError(null);
            setResult(false);
          }}
        />
        {target ? (
          <>
            <Facts values={{ Loại: target.type, 'Event ID': target.id }} />
            <p className="text-body text-fg-secondary">
              Outbox cần FAILED và contract được hỗ trợ. Inbox cần FAILED và đúng một handler; sau
              retry vẫn cần adapter redeliver sự kiện gốc.
            </p>
            <ConfirmOperation
              title={`Retry ${target.type} ${target.id}`}
              disabled={action.pending || !!error || result}
              busy={action.pending}
              onConfirm={async () => {
                const outcome = await action.run(target.type, target.id);
                if (outcome.status === 'error') setError(normalizeError(outcome.error));
                if (outcome.status === 'success') setResult(true);
                return outcome.status === 'success';
              }}
            />
          </>
        ) : null}
        {error ? (
          <>
            <Alert tone="danger">{financeError(error)} Không tự gửi lại retry.</Alert>
            <Button variant="outline" onClick={() => setTarget(undefined)}>
              Xem lại Event ID và trạng thái bên vận hành
            </Button>
          </>
        ) : null}
        {result ? (
          <Alert tone="success">
            Backend đã chấp nhận retry. Chưa xác nhận broker delivery hoặc consumer processing.
          </Alert>
        ) : null}
      </Panel>
    </div>
  );
}
