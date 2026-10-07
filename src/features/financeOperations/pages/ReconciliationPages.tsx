import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, Button } from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  DataForm,
  Facts,
  Panel,
  ResourceStatus,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import {
  BILLING,
  PLATFORM_SELECTOR,
  financeError,
  type Reconciliation,
} from '../model/financeContracts';
import { useReconciliationStart } from '../model/useReconciliationStart';
export function ReconciliationOverviewPage() {
  const { account } = useAuth();
  return <ReconciliationOverview key={account?.id} accountId={account?.id ?? ''} />;
}
function ReconciliationOverview({ accountId }: { accountId: string }) {
  const request = useReconciliationStart(accountId);
  const navigate = useNavigate();
  const [period, setPeriod] = useState<{ start: string; end: string }>();
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Đối soát toàn hệ thống</h1>
      <Alert>
        Backend chưa có API danh sách batches hoặc thống kê toàn cục. Tra cứu batch theo ID. Tạo
        batch đồng thời chạy truy vấn provider; không tự sửa ledger.
      </Alert>
      <Panel title="Tra cứu batch">
        <DataForm
          fields={[{ key: 'id', label: 'Batch ID', kind: 'guid', required: true }]}
          busy={false}
          label="Mở batch"
          onSave={async (v) => {
            void navigate(`/admin/finance/reconciliation/${v.id}`);
          }}
        />
      </Panel>
      <Panel title="Tạo và chạy đối soát">
        {request.error ? (
          <Alert tone="danger">
            {financeError(request.error)} Giữ nguyên Batch ID để khôi phục; không tự gửi lại.
          </Alert>
        ) : null}
        {request.draft ? (
          <>
            <Facts
              values={{
                'Yêu cầu trong tab': request.draft.batchId,
                'Bắt đầu': request.draft.periodStart,
                'Kết thúc': request.draft.periodEnd,
              }}
            />
            <Link
              className="text-primary underline"
              to={`/admin/finance/reconciliation/${request.draft.batchId}`}
            >
              Kiểm tra batch tại backend
            </Link>
            <ConfirmOperation
              title="Khôi phục cùng yêu cầu đối soát"
              description="Gửi cùng Batch ID và kỳ đã lưu. Backend có thể tiếp tục truy vấn provider."
              disabled={request.pending}
              busy={request.pending}
              onConfirm={async () => {
                const result = await request.start();
                if (result) void navigate(`/admin/finance/reconciliation/${result.batchId}`);
                return !!result;
              }}
            />
            <ConfirmedDraft
              id={request.draft.batchId}
              busy={request.pending}
              clear={() => {
                request.clearConfirmed();
                setPeriod(undefined);
              }}
            />
          </>
        ) : (
          <>
            <DataForm
              fields={[
                {
                  key: 'start',
                  label: 'Bắt đầu kỳ (ISO 8601 có múi giờ)',
                  kind: 'instant',
                  required: true,
                },
                {
                  key: 'end',
                  label: 'Kết thúc kỳ (ISO 8601 có múi giờ)',
                  kind: 'instant',
                  required: true,
                },
              ]}
              busy={request.pending}
              label="Xem lại kỳ đối soát"
              validate={(v) =>
                Date.parse(String(v.end)) <= Date.parse(String(v.start)) ||
                Date.parse(String(v.end)) - Date.parse(String(v.start)) > 31 * 86400000
                  ? 'Kỳ phải tăng dần và không quá 31 ngày.'
                  : undefined
              }
              onSave={async (v) => {
                setPeriod({ start: String(v.start), end: String(v.end) });
              }}
            />
            {period ? (
              <ConfirmOperation
                title="Tạo batch và truy vấn provider"
                description={`${period.start} → ${period.end}`}
                disabled={request.pending}
                busy={request.pending}
                onConfirm={async () => {
                  const result = await request.start(period.start, period.end);
                  if (result) void navigate(`/admin/finance/reconciliation/${result.batchId}`);
                  return !!result;
                }}
              />
            ) : null}
          </>
        )}
      </Panel>
    </div>
  );
}
function ConfirmedDraft({ id, busy, clear }: { id: string; busy: boolean; clear: () => void }) {
  // useAsyncResource reloads when the loader identity changes, so the loader is keyed by the batch.
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<Reconciliation>(`${BILLING}/reconciliations/${id}`, {
        authenticated: true,
        query: PLATFORM_SELECTOR,
        signal,
      }),
    [id],
  );
  const state = useAsyncResource(loader);
  return (
    <div className="space-y-3">
      <ResourceStatus {...state} errorMessage={financeError} />
      {state.status === 'success' ? (
        <>
          <p>Backend xác nhận batch: {state.data.status}.</p>
          <Button variant="outline" disabled={busy} onClick={clear}>
            Chuẩn bị kỳ đối soát khác
          </Button>
        </>
      ) : null}
    </div>
  );
}
export function ReconciliationDetailPage() {
  const { batchId = '' } = useParams();
  return <ReconciliationDetail key={batchId} id={batchId} />;
}
function ReconciliationDetail({ id }: { id: string }) {
  const resource = useManagedResource((signal) =>
    apiRequest<Reconciliation>(`${BILLING}/reconciliations/${id}`, {
      authenticated: true,
      query: PLATFORM_SELECTOR,
      signal,
    }),
  );
  const b = resource.data;
  return (
    <div className="space-y-5">
      <Link className="text-primary underline" to="/admin/finance/reconciliation">
        Đối soát
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết đối soát</h1>
      <ResourceStatus {...resource} errorMessage={financeError} />
      {b ? (
        <>
          <Panel title={b.batchId}>
            <Facts
              values={{
                Provider: b.providerCode,
                'Bắt đầu': b.periodStart,
                'Kết thúc': b.periodEnd,
                'Trạng thái': b.status,
                'Đóng lúc': b.closedAt,
              }}
            />
            <div className="flex flex-wrap gap-3">
              {b.status === 'OPEN' ? (
                <ConfirmOperation
                  title="Chạy batch đang mở"
                  disabled={!resource.writable}
                  busy={resource.busy}
                  description="Có thể truy vấn provider. Không sửa số dư hoặc tự settlement."
                  onConfirm={async () =>
                    (
                      await resource.mutate(
                        `${BILLING}/reconciliations/${id}/run`,
                        { method: 'POST', query: PLATFORM_SELECTOR },
                        'Backend đã trả kết quả chạy batch.',
                      )
                    ).status === 'success'
                  }
                />
              ) : null}
              {b.status === 'MATCHED' ? (
                <ConfirmOperation
                  title="Đóng batch đã khớp"
                  disabled={!resource.writable}
                  busy={resource.busy}
                  onConfirm={async () =>
                    (
                      await resource.mutate(
                        `${BILLING}/reconciliations/${id}/close`,
                        { method: 'POST', query: PLATFORM_SELECTOR },
                        'Backend đã đóng batch.',
                      )
                    ).status === 'success'
                  }
                />
              ) : null}
            </div>
            {b.status === 'NEED_REVIEW' ? (
              <Alert tone="warning">
                Còn chênh lệch cần kiểm tra. Không có public API điều chỉnh ledger; không thể đóng
                batch.
              </Alert>
            ) : null}
          </Panel>
          <Panel title="Kết quả theo giao dịch">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body">
                <thead>
                  <tr>
                    {[
                      'Provider transaction',
                      'System transaction',
                      'Provider amount',
                      'System amount',
                      'Kết quả',
                      'Ghi chú',
                    ].map((h) => (
                      <th key={h} className="p-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.items.map((i) => (
                    <tr key={i.itemId} className="border-t border-border">
                      <td className="p-3">{i.providerTransactionId}</td>
                      <td className="p-3">{i.paymentTransactionId ?? '—'}</td>
                      <td className="p-3">{i.providerAmount}</td>
                      <td className="p-3">{i.systemAmount ?? '—'}</td>
                      <td className="p-3">{i.matchStatus}</td>
                      <td className="p-3">{i.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!b.items.length ? (
                <p className="p-4">Backend chưa trả reconciliation items cho batch này.</p>
              ) : null}
            </div>
          </Panel>
        </>
      ) : null}
    </div>
  );
}
