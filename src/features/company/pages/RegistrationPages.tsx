import { RegistrationTimeline } from '../components/RegistrationTimeline';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';
import { DocumentViewButton } from '../components/DocumentPreview';
import { DocumentUpload, DocumentDownload } from '../components/DocumentFiles';
import { Link, useNavigate, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import {
  RecordFacts,
  RecordPanel,
  ResourceFeedback,
  PageControls,
  ConfirmAction,
} from '@/shared/ui/RecordView';
import {
  COMPANY_API,
  registrationFields,
  registrationActions,
  actionLabels,
} from '../model/companyContracts';

/** The signed-in applicant's own registrations (self-only backend list); no registration ID is typed. */
function MyRegistrationsPanel() {
  const [page, setPage] = useState(1);
  const resource = useResource<Row>(`${COMPANY_API}/business-registrations/mine`, {
    page,
    pageSize: 10,
  });
  const items = resource.data ? rows(resource.data.items) : [];
  return (
    <RecordPanel title="Hồ sơ đăng ký của tôi">
      <ResourceFeedback {...resource} />
      {resource.data && items.length === 0 ? <p>Bạn chưa có hồ sơ đăng ký doanh nghiệp.</p> : null}
      <div className="space-y-3">
        {items.map((r) => (
          <div key={text(r, 'registrationId')} className="rounded-md border border-border p-4">
            <p className="text-body font-semibold">{text(r, 'displayName')}</p>
            <RecordFacts
              value={r}
              fields={{
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                status: 'Trạng thái',
                decisionReason: 'Lý do xét duyệt',
                submittedAt: 'Ngày gửi',
                createdAt: 'Ngày tạo',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (registrationStatusLabels[text(r, key)] ?? 'Chưa xác định')
                  : key.endsWith('At')
                    ? registrationDate(r[key])
                    : text(r, key)
              }
            />
            <Link
              className="text-primary underline"
              to={`/business-registration/${text(r, 'registrationId')}`}
            >
              Mở hồ sơ
            </Link>
          </div>
        ))}
      </div>
      {resource.data ? (
        <PageControls
          page={page}
          total={Number(resource.data.total ?? 0)}
          pageSize={10}
          disabled={resource.loading || !!resource.error}
          onPage={setPage}
        />
      ) : null}
    </RecordPanel>
  );
}

export function RegistrationStartPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [error, setError] = useState<ReturnType<typeof normalizeError>>();
  const [uncertain, setUncertain] = useState(false);
  const create = useSubmitAction((signal: AbortSignal, fields: Row) =>
    apiRequest<Row>(`${COMPANY_API}/business-registrations`, {
      method: 'POST',
      body: fields,
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  return (
    <div className="w-full max-w-4xl space-y-6">
      <h1 className="text-h1 font-bold">Đăng ký doanh nghiệp</h1>
      <MyRegistrationsPanel />
      <RecordPanel title="Hồ sơ mới">
        <Alert>
          Tài khoản doanh nghiệp cần xác minh email và gửi hồ sơ để Super Admin xét duyệt. Quyền
          hoạt động của doanh nghiệp có hiệu lực sau khi được duyệt.
        </Alert>
        <ResourceFeedback
          loading={false}
          busy={create.pending}
          error={error}
          reload={() => setError(undefined)}
        />
        {uncertain ? (
          <Alert tone="warning">
            Chưa xác nhận được kết quả tạo hồ sơ. Kiểm tra với quản trị viên trước khi tạo thêm.
          </Alert>
        ) : null}
        <RecordForm
          fields={registrationFields}
          busy={create.pending || uncertain || !auth.account?.emailVerifiedAt}
          onSave={async (fields) => {
            const result = await create.run(fields);
            if (result.status === 'success')
              void navigate(
                `/business-registration/${text(row(result.value.registration), 'registrationId')}`,
              );
            else if (result.status === 'error') {
              const err = normalizeError(result.error);
              setError(err);
              setUncertain(err.category === 'network' || err.category === 'server');
            }
          }}
        />
      </RecordPanel>
    </div>
  );
}

export function RegistrationQueuePage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const resource = useResource<Row>(`${COMPANY_API}/admin/business-registrations`, {
    page,
    pageSize: 20,
    status: status || null,
  });
  return (
    <div className="w-full max-w-5xl space-y-4">
      <label>
        Trạng thái{' '}
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="min-h-11 border border-border bg-surface p-2"
        >
          <option value="">Tất cả</option>
          {['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO', 'APPROVED', 'REJECTED'].map(
            (s) => (
              <option key={s} value={s}>
                {registrationStatusLabels[s]}
              </option>
            ),
          )}
        </select>
      </label>
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <>
          <div className="space-y-3">
            {rows(resource.data.items).length === 0 ? (
              <Alert>Không có hồ sơ khớp bộ lọc.</Alert>
            ) : null}
            {rows(resource.data.items).map((r) => (
              <RecordPanel
                key={text(r, 'registrationId')}
                title={text(r, 'displayName') || text(r, 'legalName') || 'Hồ sơ doanh nghiệp'}
              >
                <RecordFacts
                  value={r}
                  fields={{ status: 'Trạng thái', submittedAt: 'Ngày gửi' }}
                  renderValue={(key) =>
                    key === 'status'
                      ? (registrationStatusLabels[text(r, key)] ?? 'Chưa xác định')
                      : registrationDate(r[key])
                  }
                />
                <Link
                  className="text-primary underline"
                  to={`/admin/companies/registrations/${r.registrationId}`}
                >
                  Xem hồ sơ
                </Link>
              </RecordPanel>
            ))}
          </div>
          <PageControls
            page={page}
            total={Number(resource.data.total)}
            onPage={setPage}
            disabled={resource.loading || resource.busy}
          />
        </>
      ) : null}
    </div>
  );
}

export function RegistrationDetailPage({
  admin = false,
  registrationId,
  embedded = false,
  onChanged,
}: {
  admin?: boolean;
  registrationId?: string;
  embedded?: boolean;
  onChanged?: () => void;
}) {
  const params = useParams();
  const id = registrationId ?? params.id ?? '';
  const base = `${COMPANY_API}/${admin ? 'admin/' : ''}business-registrations/${id}`;
  const resource = useResource<Row>(base);
  const history = useResource<Row[]>(`${base}/history`);
  const evidence = useResource<Row[]>(`${base}/documents`);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState('');
  const reg = resource.data ? row(resource.data.registration) : null;
  const company = resource.data ? row(resource.data.company) : null;
  async function action(action: string) {
    if (!reg) return;
    const result = await resource.mutate(`${base}/${action}`, {
      version: version(reg),
      ...(admin ? { reason: reason || null } : {}),
    });
    if (result.status === 'success') {
      setSuccess(
        action === 'approve' ? 'Đã duyệt hồ sơ doanh nghiệp.' : 'Thao tác đã được ghi nhận.',
      );
      onChanged?.();
      history.reload();
      evidence.reload();
    }
  }
  return (
    <div className="w-full max-w-4xl space-y-6">
      {admin && !embedded ? (
        <Link className="text-primary underline" to="/admin/companies?tab=registrations">
          Về hồ sơ đăng ký
        </Link>
      ) : null}
      {!embedded ? <h1 className="text-h1 font-bold">Hồ sơ đăng ký doanh nghiệp</h1> : null}
      <ResourceFeedback
        {...resource}
        message={
          resource.error?.code === 'REGISTRATION_SUPPLEMENT_REQUIRED'
            ? 'Bạn cần sửa thông tin doanh nghiệp hoặc bổ sung tài liệu sau lần trả hồ sơ trước khi gửi lại.'
            : undefined
        }
      />
      {success ? <Alert tone="success">{success}</Alert> : null}
      {reg && company ? (
        <>
          <RecordPanel title={embedded ? 'Hồ sơ đăng ký' : text(company, 'displayName')}>
            {!embedded ? (
              <RecordFacts
                value={company}
                fields={Object.fromEntries(registrationFields.map((f) => [f.key, f.label]))}
              />
            ) : null}
            <RecordFacts
              value={reg}
              fields={{
                status: 'Trạng thái',
                decisionReason: 'Lý do xét duyệt',
                submittedAt: 'Ngày gửi',
                reviewedAt: 'Ngày xét duyệt',
              }}
              renderValue={(key) =>
                key === 'status'
                  ? (registrationStatusLabels[text(reg, key)] ?? text(reg, key))
                  : key.endsWith('At')
                    ? registrationDate(reg[key])
                    : text(reg, key)
              }
            />
            {!admin && ['NEED_MORE_INFO', 'REJECTED'].includes(text(reg, 'status')) ? (
              <Alert tone="warning" title="Hồ sơ cần bổ sung để xét duyệt lại">
                Xem lý do xét duyệt và lịch sử bên dưới. Sửa thông tin hoặc bổ sung tài liệu, sau đó
                chọn Gửi lại trên chính hồ sơ này. Không cần tạo Company hoặc hồ sơ mới.
              </Alert>
            ) : null}
            {!admin && ['DRAFT', 'NEED_MORE_INFO', 'REJECTED'].includes(text(reg, 'status')) ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setEditing(!editing)}
                  disabled={!resource.writable}
                >
                  Sửa hồ sơ / bổ sung
                </Button>
                {editing ? (
                  <RecordForm
                    key={version(reg)}
                    fields={registrationFields}
                    initial={company}
                    busy={!resource.writable}
                    onSave={async (f) => {
                      const result = await resource.mutate(
                        base,
                        { ...f, version: version(reg), companyVersion: version(company) },
                        'PUT',
                      );
                      if (result.status === 'success') setEditing(false);
                    }}
                  />
                ) : null}
              </>
            ) : null}
            {admin && registrationActions(text(reg, 'status'), true).length ? (
              <label className="block">
                Lý do / yêu cầu bổ sung
                <textarea
                  className="block w-full rounded-sm border border-border p-3"
                  value={reason}
                  maxLength={2000}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              {registrationActions(text(reg, 'status'), admin).map((a) =>
                a === 'reject' ? (
                  <ConfirmAction
                    key={a}
                    title="Từ chối hồ sơ"
                    disabled={!resource.writable || !reason.trim()}
                    onConfirm={() => void action(a)}
                  />
                ) : (
                  <Button
                    key={a}
                    disabled={!resource.writable || (a === 'request-more-info' && !reason.trim())}
                    onClick={() => void action(a)}
                  >
                    {actionLabels[a]}
                  </Button>
                ),
              )}
            </div>
          </RecordPanel>
          <RecordPanel title="Lịch sử">
            <ResourceFeedback {...history} />
            <RegistrationTimeline registration={reg} history={history.data ?? []} />
          </RecordPanel>
          <RecordPanel title="Tài liệu minh chứng">
            <ResourceFeedback {...evidence} />
            {!evidence.loading && evidence.data?.length === 0 ? <p>Chưa có tài liệu.</p> : null}
            {evidence.data?.map((r) => (
              <div key={text(r, 'documentId')}>
                <RecordFacts
                  value={r}
                  fields={{ fileName: 'Tên tệp', documentType: 'Loại', contentType: 'Định dạng' }}
                />
                {admin ? (
                  <DocumentViewButton
                    path={`${base}/documents/${text(r, 'documentId')}/view`}
                    name={text(r, 'fileName')}
                  />
                ) : (
                  <DocumentDownload
                    path={`${base}/documents/${text(r, 'documentId')}/download`}
                    fileName={text(r, 'fileName')}
                  />
                )}
              </div>
            ))}
            {!admin && ['DRAFT', 'NEED_MORE_INFO', 'REJECTED'].includes(text(reg, 'status')) ? (
              <DocumentUpload
                key={version(reg)}
                path={base}
                version={version(reg)}
                requiredLegal
                disabled={!resource.writable}
                onUploaded={() => {
                  resource.reload();
                  evidence.reload();
                }}
              />
            ) : null}
          </RecordPanel>
        </>
      ) : null}
    </div>
  );
}
