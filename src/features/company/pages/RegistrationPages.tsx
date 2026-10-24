import type { RegistrationDocumentChecklist } from '../model/documentTypes';
import { DocumentChecklistNotice } from '../components/DocumentChecklistNotice';
import {
  ApplicantRegistrationWorkspace,
  RegistrationJourney,
} from '../components/ApplicantRegistrationWorkspace';
import { RegistrationApprovalProgress } from '../components/RegistrationApprovalProgress';
import { companyFailureMessage } from '../model/companyProfileValidation';
import { RegistrationTimeline } from '../components/RegistrationTimeline';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';
import { RecordPreviewLayout } from '@/shared/ui/RecordPreview';
import { AdminCompanyPreview } from '../components/AdminCompanyPreview';
import { BusinessRegistrationForm } from '../components/BusinessRegistrationForm';
import { RegistrationReviewActions } from '../components/RegistrationReviewActions';
import { DocumentViewButton } from '../components/DocumentPreview';
import { Link, useNavigate, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyBlock,
  Icon,
  PageHeader,
  StatusBadge,
  type StatusTone,
} from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API, registrationFields } from '../model/companyContracts';

/** The signed-in applicant's own registrations (self-only backend list); no registration ID is typed. */
function MyRegistrationsPanel({
  resource,
  page,
  onPage,
}: {
  resource: ReturnType<typeof useResource<Row>>;
  page: number;
  onPage: (page: number) => void;
}) {
  const items = resource.data ? rows(resource.data.items) : [];
  if (resource.data && items.length === 0) return null;
  return (
    <RecordPanel title="Hồ sơ đăng ký của tôi">
      <ResourceFeedback {...resource} />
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
          onPage={onPage}
        />
      ) : null}
    </RecordPanel>
  );
}

export function RegistrationStartPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [page, setPage] = useState(1);
  const mine = useResource<Row>(`${COMPANY_API}/business-registrations/mine`, {
    page,
    pageSize: 10,
  });
  const hasRegistration =
    Number(mine.data?.total ?? 0) > 0 || rows(mine.data?.items ?? []).length > 0;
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
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHeader
        title="Đăng ký doanh nghiệp"
        description="Hoàn thiện thông tin và giấy tờ để bắt đầu sử dụng BizConnect."
      />
      {!hasRegistration ? <RegistrationJourney active={1} /> : null}
      {!auth.account?.emailVerifiedAt ? (
        <Alert
          tone="warning"
          action={
            <Link className="font-semibold underline" to="/verify-email">
              Xác thực email
            </Link>
          }
        >
          Xác thực email trước khi tạo hồ sơ.
        </Alert>
      ) : null}
      <MyRegistrationsPanel resource={mine} page={page} onPage={setPage} />
      <RegistrationApprovalProgress
        source={mine}
        registration={
          Number(mine.data?.total ?? 0) === 1 ? rows(mine.data?.items ?? [])[0] : undefined
        }
      />
      {hasRegistration ? (
        <Alert>
          Mỗi tài khoản chỉ đăng ký một doanh nghiệp. Mở hồ sơ hiện có để theo dõi hoặc bổ sung
          thông tin.
        </Alert>
      ) : null}
      {mine.data && !mine.loading && !mine.error && !hasRegistration ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <RecordPanel title="Thông tin hồ sơ">
            <p className="mb-6 text-body text-fg-secondary">
              Thông tin có dấu * là bắt buộc. Sau khi lưu, tải giấy đăng ký kinh doanh và gửi hồ sơ
              xét duyệt.
            </p>
            <ResourceFeedback
              loading={false}
              busy={create.pending}
              error={error}
              message={companyFailureMessage(error?.code)}
              reload={() => setError(undefined)}
            />
            {uncertain ? (
              <Alert tone="warning">
                Chưa xác nhận được kết quả tạo hồ sơ. Kiểm tra với quản trị viên trước khi tạo thêm.
              </Alert>
            ) : null}
            <BusinessRegistrationForm
              submitLabel="Lưu và tiếp tục"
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
                  if (err.code === 'REGISTRATION_ALREADY_EXISTS') mine.reload();
                  setUncertain(err.category === 'network' || err.category === 'server');
                }
              }}
            />
          </RecordPanel>
          <aside
            aria-label="Chuẩn bị hồ sơ"
            className="rounded-2xl border border-border bg-surface p-5 shadow-card lg:sticky lg:top-48"
          >
            <h2 className="font-semibold">Chuẩn bị trước khi bắt đầu</h2>
            <ul className="mt-4 space-y-4 text-body text-fg-secondary">
              <li className="flex gap-3">
                <Icon name="business" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Thông tin pháp lý và mã số thuế của doanh nghiệp.
              </li>
              <li className="flex gap-3">
                <Icon name="document" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Các giấy tờ theo danh mục quản trị viên yêu cầu, định dạng PDF, PNG hoặc JPEG.
              </li>
              <li className="flex gap-3">
                <Icon name="mail" className="mt-1 h-4 w-4 shrink-0 text-primary" />
                Email, số điện thoại và địa chỉ liên hệ.
              </li>
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-caption text-fg-secondary">
              Lưu thông tin ở bước này chưa gửi xét duyệt. Bạn sẽ tải giấy tờ và kiểm tra hồ sơ ở
              bước tiếp theo.
            </p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

const queueStatusTones: Record<string, StatusTone> = {
  NEED_MORE_INFO: 'warning',
  SUBMITTED: 'info',
  UNDER_REVIEW: 'info',
};

export function RegistrationQueuePage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const resource = useResource<Row>(`${COMPANY_API}/admin/business-registrations`, {
    page,
    pageSize: 20,
    status: status || null,
  });

  const items = resource.data ? rows(resource.data.items) : [];
  const total = Number(resource.data?.total ?? 0);

  return (
    <RecordPreviewLayout
      preview={
        selected ? (
          <AdminCompanyPreview
            key={selected}
            id={selected}
            kind="registration"
            onClose={() => setSelected(null)}
          />
        ) : null
      }
    >
      <div className="space-y-5">
        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-fg flex items-center gap-2">
              <span>Trạng thái hồ sơ:</span>
              <select
                value={status}
                onChange={(e) => {
                  setSelected(null);
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs"
              >
                <option value="">Tất cả hồ sơ chờ xử lý</option>
                {['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'].map((s) => (
                  <option key={s} value={s}>
                    {registrationStatusLabels[s]}
                  </option>
                ))}
              </select>
            </label>

            {status ? (
              <Button
                variant="ghost"
                className="text-xs"
                onClick={() => {
                  setSelected(null);
                  setStatus('');
                  setPage(1);
                }}
              >
                Xóa bộ lọc
              </Button>
            ) : null}
          </div>

          <div className="text-xs text-fg-muted font-medium">
            Tìm thấy <span className="font-bold text-fg">{total}</span> hồ sơ
          </div>
        </div>

        <ResourceFeedback {...resource} />

        {resource.data ? (
          <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-title font-semibold text-fg">Hồ sơ đăng ký chờ xử lý</h2>
            </div>

            {items.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="document"
                  title="Không có hồ sơ chờ xử lý"
                  description="Không có hồ sơ đã gửi, đang xét duyệt hoặc cần bổ sung theo bộ lọc hiện tại. Doanh nghiệp đã duyệt được quản lý ở tab riêng."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-subtle text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="px-5 py-3.5">Doanh nghiệp</th>
                      <th className="px-4 py-3.5">Mã số thuế</th>
                      <th className="px-4 py-3.5">Trạng thái</th>
                      <th className="px-4 py-3.5">Ngày gửi</th>
                      <th className="px-5 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((r) => {
                      const rName =
                        text(r, 'displayName') || text(r, 'legalName') || 'Hồ sơ doanh nghiệp';
                      const rTax = text(r, 'taxId');
                      const rStatus = text(r, 'status');
                      const rId = text(r, 'registrationId');

                      return (
                        <tr
                          key={rId}
                          aria-selected={selected === rId}
                          className={
                            selected === rId
                              ? 'bg-primary-subtle'
                              : 'hover:bg-subtle/50 transition-colors'
                          }
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                                {rName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  aria-expanded={selected === rId}
                                  onClick={() => setSelected(rId)}
                                  className="font-semibold text-fg hover:text-primary transition-colors line-clamp-1"
                                >
                                  {rName}
                                </button>
                                {text(r, 'legalName') &&
                                text(r, 'displayName') !== text(r, 'legalName') ? (
                                  <p className="text-xs text-fg-muted line-clamp-1">
                                    {text(r, 'legalName')}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className="font-mono text-xs px-2 py-1 rounded bg-subtle border border-border text-fg font-medium">
                              {rTax || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <StatusBadge
                              label={registrationStatusLabels[rStatus] ?? 'Chưa xác định'}
                              tone={queueStatusTones[rStatus] ?? 'neutral'}
                            />
                          </td>
                          <td className="px-4 py-4 text-xs text-fg-secondary">
                            {registrationDate(r.submittedAt)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelected(rId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                            >
                              <span>Xem xét hồ sơ</span>
                              <Icon name="arrowRight" className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="p-4 border-t border-border">
              <PageControls
                page={page}
                total={total}
                onPage={(value) => {
                  setSelected(null);
                  setPage(value);
                }}
                disabled={resource.loading || resource.busy}
              />
            </div>
          </div>
        ) : null}
      </div>
    </RecordPreviewLayout>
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
  const [success, setSuccess] = useState('');
  const [deletingDocument, setDeletingDocument] = useState<Row | null>(null);
  const reg = resource.data ? row(resource.data.registration) : null;
  const company = resource.data ? row(resource.data.company) : null;
  const status = reg ? text(reg, 'status') : '';
  const editable = !admin && ['DRAFT', 'NEED_MORE_INFO', 'REJECTED'].includes(status);
  const returned = ['NEED_MORE_INFO', 'REJECTED'].includes(status);
  const lastDecision = [...(history.data ?? [])]
    .filter((item) => text(item, 'toStatus') === status)
    .sort((a, b) => Date.parse(text(b, 'changedAt')) - Date.parse(text(a, 'changedAt')))[0];
  const reason = reg
    ? text(reg, 'decisionReason') || (returned && lastDecision ? text(lastDecision, 'reason') : '')
    : '';

  async function action(name: string, decisionReason?: string) {
    if (!reg) return false;
    setSuccess('');
    const result = await resource.mutate(`${base}/${name}`, {
      version: version(reg),
      ...(admin && name === 'request-more-info' ? { reason: decisionReason?.trim() } : {}),
    });
    if (result.status !== 'success') {
      if (
        result.status === 'error' &&
        normalizeError(result.error).code === 'REGISTRATION_DOCUMENTS_REQUIRED'
      ) {
        resource.reload();
        evidence.reload();
      }
      return false;
    }
    setSuccess(
      name === 'approve'
        ? 'Đã duyệt hồ sơ doanh nghiệp.'
        : name === 'request-more-info'
          ? 'Đã lưu yêu cầu bổ sung để doanh nghiệp xem và cập nhật.'
          : 'Đã gửi hồ sơ xét duyệt. Bạn có thể theo dõi kết quả tại đây.',
    );
    onChanged?.();
    history.reload();
    evidence.reload();
    return true;
  }
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {!embedded ? (
        <PageHeader
          title={admin ? 'Xét duyệt hồ sơ doanh nghiệp' : 'Hồ sơ đăng ký doanh nghiệp'}
          description={
            admin
              ? 'Đối chiếu thông tin, giấy tờ và ghi rõ kết quả xét duyệt.'
              : 'Theo dõi hồ sơ, bổ sung giấy tờ và xem kết quả xét duyệt.'
          }
        />
      ) : null}
      {admin && !embedded ? (
        <Link className="text-primary underline" to="/admin/companies?tab=registrations">
          Về hồ sơ đăng ký
        </Link>
      ) : null}
      <ResourceFeedback
        {...resource}
        message={
          resource.error?.code === 'REGISTRATION_SUPPLEMENT_REQUIRED'
            ? 'Bạn cần sửa thông tin doanh nghiệp hoặc bổ sung tài liệu sau lần trả hồ sơ trước khi gửi lại.'
            : companyFailureMessage(resource.error?.code)
        }
      />
      {success ? <Alert tone="success">{success}</Alert> : null}
      <ConfirmDialog
        open={!!deletingDocument}
        title="Xóa giấy tờ"
        description={`Xóa "${deletingDocument ? text(deletingDocument, 'fileName') : ''}" khỏi hồ sơ. Nếu xóa giấy đăng ký kinh doanh, bạn cần tải giấy hợp lệ lên lại trước khi gửi.`}
        confirmLabel="Xóa tệp"
        cancelLabel="Quay lại"
        busy={resource.busy}
        confirmDisabled={
          !resource.writable ||
          !editable ||
          !deletingDocument ||
          evidence.loading ||
          !!evidence.error
        }
        onCancel={() => setDeletingDocument(null)}
        onConfirm={() => {
          if (!reg || !deletingDocument) return;
          void resource
            .mutate(
              `${base}/documents/${text(deletingDocument, 'documentId')}`,
              { version: version(reg) },
              'DELETE',
            )
            .then((result) => {
              if (result.status === 'success') {
                setDeletingDocument(null);
                setSuccess('Đã xóa giấy tờ khỏi hồ sơ.');
                evidence.reload();
              }
            });
        }}
      >
        {resource.error ? (
          <ResourceFeedback
            loading={resource.loading}
            busy={false}
            error={resource.error}
            reload={() => {
              resource.reload();
              evidence.reload();
            }}
          />
        ) : null}
      </ConfirmDialog>
      {reg && company ? (
        admin ? (
          <div className="management-detail-columns">
            <div className="management-content">
              {!embedded ? (
                <RecordPanel title={text(company, 'displayName') || 'Thông tin doanh nghiệp'}>
                  <RecordFacts
                    value={{
                      ...company,
                      email: text(company, 'email') || 'Không có',
                      phone: text(company, 'phone') || 'Không có',
                      address: text(company, 'address') || 'Không có',
                    }}
                    fields={Object.fromEntries(
                      registrationFields
                        .filter((field) => field.key !== 'logoObjectKey')
                        .map((field) => [field.key, field.label]),
                    )}
                  />
                  <p className="mt-4 text-body">
                    Ngành nghề:{' '}
                    {rows(resource.data?.industries ?? [])
                      .map((item) => text(item, 'name'))
                      .join(', ') || 'Chưa chọn'}
                  </p>
                </RecordPanel>
              ) : null}
              <RecordPanel title="Tài liệu minh chứng">
                <ResourceFeedback {...evidence} />
                {status !== 'APPROVED' ? (
                  <DocumentChecklistNotice
                    checklist={
                      resource.data?.documentChecklist as RegistrationDocumentChecklist | undefined
                    }
                  />
                ) : null}
                <div className="space-y-3">
                  {evidence.data?.map((document) => (
                    <div
                      key={text(document, 'documentId')}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-page p-4"
                    >
                      <div>
                        <p className="font-medium">{text(document, 'fileName')}</p>
                        <p className="text-caption text-fg-muted">
                          {text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp'}
                        </p>
                      </div>
                      <DocumentViewButton
                        path={`${base}/documents/${text(document, 'documentId')}/view`}
                        name={text(document, 'fileName')}
                      />
                    </div>
                  ))}
                </div>
              </RecordPanel>
              <RecordPanel title="Lịch sử">
                <ResourceFeedback {...history} />
                <RegistrationTimeline registration={reg} history={history.data ?? []} />
              </RecordPanel>
            </div>
            <div className="management-content">
              <RecordPanel title="Tình trạng hồ sơ">
                <div className="space-y-4">
                  <StatusBadge
                    label={registrationStatusLabels[status] ?? 'Chưa xác định'}
                    tone={returned ? 'warning' : status === 'APPROVED' ? 'success' : 'info'}
                  />
                  <RecordFacts
                    value={reg}
                    fields={{ submittedAt: 'Ngày gửi', reviewedAt: 'Ngày xử lý' }}
                    renderValue={(key) => registrationDate(reg[key])}
                  />
                  {reason ? (
                    <Alert
                      tone={returned ? 'warning' : 'info'}
                      title={
                        status === 'NEED_MORE_INFO' ? 'Nội dung cần bổ sung' : 'Lý do xét duyệt'
                      }
                    >
                      {reason}
                    </Alert>
                  ) : null}
                  <Button
                    variant="outline"
                    disabled={resource.loading || resource.busy}
                    onClick={() => {
                      resource.reload();
                      history.reload();
                      evidence.reload();
                    }}
                  >
                    Cập nhật trạng thái
                  </Button>
                </div>
              </RecordPanel>
              <RecordPanel title="Xét duyệt hồ sơ">
                <RegistrationReviewActions
                  status={status}
                  writable={resource.writable}
                  busy={resource.busy}
                  error={resource.error}
                  onReload={resource.reload}
                  onAction={action}
                />
              </RecordPanel>
            </div>
          </div>
        ) : (
          <ApplicantRegistrationWorkspace
            key={id}
            base={base}
            resource={resource}
            evidence={evidence}
            history={history}
            reason={reason}
            approval={
              <RegistrationApprovalProgress
                source={resource}
                registration={{ ...reg, companyId: text(company, 'companyId') }}
              />
            }
            onSave={async (fields) => {
              const result = await resource.mutate(
                base,
                { ...fields, version: version(reg), companyVersion: version(company) },
                'PUT',
              );
              if (result.status === 'success') {
                setSuccess('Đã lưu thông tin doanh nghiệp.');
                return true;
              }
              return false;
            }}
            onAction={action}
            onDelete={setDeletingDocument}
            onRefresh={() => {
              resource.reload();
              evidence.reload();
              history.reload();
            }}
          />
        )
      ) : null}
    </div>
  );
}
