import { useCallback, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  ActionFeedbackAlert,
  DocumentList,
  InformationRequestList,
  platformApi,
  platformErrorMessage,
  RegistrationFieldsView,
  RegistrationHistoryView,
  registrationStatus,
  useResourceAction,
  type AssociationRegistration,
  type RegistrationInformationRequest,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  buttonClassName,
  ConfirmDialog,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { applicantActions } from '../model/registrationForm';
import { onboardingPaths } from '../onboardingPaths';

const STATUS_GUIDANCE: Record<
  string,
  { tone: 'info' | 'warning' | 'success' | 'danger'; text: string }
> = {
  DRAFT: {
    tone: 'info',
    text: 'Hồ sơ đang ở dạng nháp. Hoàn thiện thông tin, chọn gói dịch vụ rồi gửi xét duyệt.',
  },
  SUBMITTED: { tone: 'info', text: 'Hồ sơ đã được gửi và đang chờ Quản trị nền tảng xem xét.' },
  UNDER_REVIEW: { tone: 'info', text: 'Quản trị nền tảng đang xét duyệt hồ sơ.' },
  NEED_MORE_INFO: {
    tone: 'warning',
    text: 'Quản trị nền tảng cần bạn bổ sung thông tin. Phản hồi yêu cầu bên dưới; hồ sơ sẽ tự động được gửi lại khi không còn yêu cầu nào đang mở.',
  },
  APPROVED: {
    tone: 'success',
    text: 'Hồ sơ đã được duyệt. Thanh toán kỳ đầu của gói dịch vụ để hệ thống khởi tạo hiệp hội.',
  },
  REJECTED: { tone: 'danger', text: 'Hồ sơ đã bị từ chối.' },
  WITHDRAWN: { tone: 'info', text: 'Bạn đã rút hồ sơ này. Hồ sơ không thể tiếp tục xử lý.' },
};

function RespondForm({
  request,
  busy,
  onRespond,
}: {
  request: RegistrationInformationRequest;
  busy: boolean;
  onRespond: (message: string) => Promise<boolean>;
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | undefined>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      setError('Vui lòng nhập nội dung phản hồi.');
      return;
    }
    setError(undefined);
    if (await onRespond(message.trim())) setMessage('');
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <TextAreaField
        label="Phản hồi của bạn"
        name={`response-${request.informationRequestId}`}
        required
        rows={3}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        error={error}
      />
      <div>
        <Button type="submit" loading={busy}>
          Gửi phản hồi
        </Button>
      </div>
    </form>
  );
}

const EMPTY_DOCUMENT = {
  documentType: '',
  fileName: '',
  objectKey: '',
  mimeType: '',
  checksum: '',
};

function DocumentMetadataForm({
  busy,
  onAdd,
}: {
  busy: boolean;
  onAdd: (document: typeof EMPTY_DOCUMENT) => Promise<boolean>;
}) {
  const [values, setValues] = useState(EMPTY_DOCUMENT);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof EMPTY_DOCUMENT, string>>>({});
  const update = (field: keyof typeof EMPTY_DOCUMENT, value: string) =>
    setValues((previous) => ({ ...previous, [field]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = {
      documentType: values.documentType.trim() ? undefined : 'Vui lòng nhập loại tài liệu.',
      fileName: values.fileName.trim() ? undefined : 'Vui lòng nhập tên tệp.',
      objectKey: values.objectKey.trim() ? undefined : 'Vui lòng nhập mã tham chiếu lưu trữ.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (await onAdd(values)) setValues(EMPTY_DOCUMENT);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-md border border-border p-4"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Loại tài liệu"
          name="documentType"
          required
          maxLength={50}
          value={values.documentType}
          onChange={(event) => update('documentType', event.target.value)}
          error={errors.documentType}
          hint="Ví dụ: Quyết định thành lập, Điều lệ."
        />
        <TextField
          label="Tên tệp"
          name="fileName"
          required
          maxLength={255}
          value={values.fileName}
          onChange={(event) => update('fileName', event.target.value)}
          error={errors.fileName}
        />
        <TextField
          label="Mã tham chiếu lưu trữ (objectKey)"
          name="objectKey"
          required
          maxLength={500}
          value={values.objectKey}
          onChange={(event) => update('objectKey', event.target.value)}
          error={errors.objectKey}
          hint="Mã do kho lưu trữ tài liệu cấp. Hệ thống không kiểm tra hay tải tệp từ mã này."
        />
        <TextField
          label="Định dạng (MIME)"
          name="mimeType"
          maxLength={120}
          value={values.mimeType}
          onChange={(event) => update('mimeType', event.target.value)}
          hint="Không bắt buộc, ví dụ application/pdf."
        />
      </div>
      <div>
        <Button type="submit" variant="outline" loading={busy}>
          Lưu thông tin tài liệu
        </Button>
      </div>
    </form>
  );
}

/** `/association-registration/:registrationId`: status, actions, review rounds and history. */
export function RegistrationDetailPage() {
  const { registrationId = '' } = useParams();
  const location = useLocation();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getMyRegistration(registrationId, signal),
    [registrationId],
  );
  const registration = useAsyncResource(loader);
  const action = useResourceAction(registration.reload);
  const [confirm, setConfirm] = useState<'submit' | 'withdraw' | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [showDocumentForm, setShowDocumentForm] = useState(false);

  const data = registration.data;
  const navigationNotice =
    (location.state as { notice?: string } | null)?.notice === 'created'
      ? 'Đã tạo hồ sơ nháp.'
      : (location.state as { notice?: string } | null)?.notice === 'saved'
        ? 'Đã lưu thay đổi.'
        : null;

  const applyResult = (value: AssociationRegistration) => registration.setData(() => value);

  async function submit() {
    await action.execute((signal) => platformApi.submitRegistration(registrationId, signal), {
      success: 'Đã gửi hồ sơ xét duyệt.',
      onSuccess: applyResult,
      reloadOnSuccess: false,
      errors: {
        conflict:
          'Không thể gửi: hồ sơ không còn ở trạng thái nháp hoặc gói dịch vụ đã chọn không còn hiệu lực. Dữ liệu mới nhất đã được tải lại.',
        forbidden:
          'Tài khoản chưa đủ điều kiện gửi hồ sơ (cần đang hoạt động và đã xác thực email).',
      },
    });
    setConfirm(null);
  }

  async function withdraw() {
    const reason = withdrawReason.trim() ? withdrawReason.trim() : null;
    await action.execute(
      (signal) => platformApi.withdrawRegistration(registrationId, reason, signal),
      { success: 'Đã rút hồ sơ.', onSuccess: applyResult, reloadOnSuccess: false },
    );
    setConfirm(null);
    setWithdrawReason('');
  }

  async function respond(requestId: string, message: string) {
    const value = await action.execute(
      (signal) => platformApi.respondInformationRequest(registrationId, requestId, message, signal),
      { success: 'Đã gửi phản hồi.', onSuccess: applyResult, reloadOnSuccess: false },
    );
    return value !== undefined;
  }

  async function addDocument(document: typeof EMPTY_DOCUMENT) {
    const value = await action.execute(
      (signal) =>
        platformApi.addRegistrationDocument(
          registrationId,
          {
            documentType: document.documentType.trim(),
            fileName: document.fileName.trim(),
            objectKey: document.objectKey.trim(),
            mimeType: document.mimeType.trim() ? document.mimeType.trim() : null,
            checksum: document.checksum.trim() ? document.checksum.trim() : null,
          },
          signal,
        ),
      { success: 'Đã lưu thông tin tài liệu.' },
    );
    if (value) setShowDocumentForm(false);
    return value !== undefined;
  }

  async function deleteDocument() {
    if (!deleteTarget) return;
    await action.execute(
      (signal) => platformApi.deleteRegistrationDocument(registrationId, deleteTarget, signal),
      { success: 'Đã xóa thông tin tài liệu.' },
    );
    setDeleteTarget(null);
  }

  if (registration.status === 'error' && !data) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <Panel flush>
          <ErrorBlock
            error={registration.error}
            message={platformErrorMessage(registration.error, {
              notFound: 'Không tìm thấy hồ sơ hoặc hồ sơ không thuộc tài khoản của bạn.',
            })}
            onRetry={registration.reload}
          />
        </Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }

  const actions = applicantActions(data.status);
  const status = registrationStatus(data.status);
  const guidance = STATUS_GUIDANCE[data.status];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={data.legalName}
        meta={<StatusBadge label={status.label} tone={status.tone} />}
        breadcrumbs={[
          { label: 'Đăng ký hiệp hội', to: onboardingPaths.registrations },
          { label: data.shortName ?? data.legalName },
        ]}
        actions={
          <>
            {actions.canEdit ? (
              <Link
                to={onboardingPaths.editRegistration(data.associationRegistrationId)}
                className={buttonClassName('outline')}
              >
                Chỉnh sửa
              </Link>
            ) : null}
            {actions.canWithdraw ? (
              <Button variant="outline" onClick={() => setConfirm('withdraw')}>
                Rút hồ sơ
              </Button>
            ) : null}
            {actions.canSubmit ? (
              <Button onClick={() => setConfirm('submit')}>Gửi xét duyệt</Button>
            ) : null}
            {actions.canPay ? (
              <Link
                to={onboardingPaths.payment(data.associationRegistrationId)}
                className={buttonClassName('primary')}
              >
                Thanh toán kỳ đầu
              </Link>
            ) : null}
          </>
        }
      />

      {navigationNotice && !action.feedback ? (
        <Alert tone="success">{navigationNotice}</Alert>
      ) : null}
      <ActionFeedbackAlert feedback={action.feedback} />
      {guidance ? (
        <Alert tone={guidance.tone} title={status.label}>
          {guidance.text}
          {data.status === 'REJECTED' && data.rejectionReason ? (
            <span className="mt-1 block whitespace-pre-line text-fg">
              Lý do: {data.rejectionReason}
            </span>
          ) : null}
        </Alert>
      ) : null}
      {actions.canSubmit && !data.requestedPlanVersion ? (
        <Alert tone="warning">Hãy chọn gói dịch vụ trước khi gửi xét duyệt.</Alert>
      ) : null}

      <Panel title="Thông tin hồ sơ">
        <RegistrationFieldsView registration={data} />
      </Panel>

      <Panel title="Yêu cầu bổ sung thông tin">
        <InformationRequestList
          requests={data.informationRequests}
          renderOpenAction={
            actions.canRespond
              ? (request) => (
                  <RespondForm
                    request={request}
                    busy={action.pending}
                    onRespond={(message) => respond(request.informationRequestId, message)}
                  />
                )
              : undefined
          }
        />
      </Panel>

      <Panel
        title="Tài liệu"
        description="BizConnect hiện chỉ lưu thông tin mô tả tài liệu (loại, tên tệp, mã tham chiếu). Hệ thống chưa hỗ trợ tải tệp lên hoặc tải xuống."
        actions={
          actions.canAddDocument && !showDocumentForm ? (
            <Button variant="outline" onClick={() => setShowDocumentForm(true)}>
              Khai báo tài liệu
            </Button>
          ) : null
        }
      >
        {showDocumentForm ? (
          <DocumentMetadataForm busy={action.pending} onAdd={addDocument} />
        ) : null}
        <DocumentList
          documents={data.documents}
          renderAction={
            actions.canDeleteDocument
              ? (document) => (
                  <Button
                    variant="ghost"
                    aria-label={`Xóa tài liệu ${document.fileName}`}
                    onClick={() => setDeleteTarget(document.associationRegistrationDocumentId)}
                  >
                    Xóa
                  </Button>
                )
              : undefined
          }
        />
      </Panel>

      <Panel title="Lịch sử">
        <RegistrationHistoryView registration={data} />
      </Panel>

      <ConfirmDialog
        open={confirm === 'submit'}
        title="Gửi hồ sơ xét duyệt?"
        description="Sau khi gửi, bạn không thể chỉnh sửa hồ sơ trừ khi Quản trị nền tảng yêu cầu bổ sung."
        confirmLabel="Gửi xét duyệt"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void submit()}
      />
      <ConfirmDialog
        open={confirm === 'withdraw'}
        title="Rút hồ sơ đăng ký?"
        description="Hồ sơ đã rút không thể tiếp tục xử lý. Bạn sẽ cần tạo hồ sơ mới nếu muốn đăng ký lại."
        confirmLabel="Rút hồ sơ"
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void withdraw()}
      >
        <TextAreaField
          label="Lý do (không bắt buộc)"
          name="withdrawReason"
          rows={3}
          value={withdrawReason}
          onChange={(event) => setWithdrawReason(event.target.value)}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Xóa thông tin tài liệu?"
        description={`Thông tin tài liệu “${data.documents.find((item) => item.associationRegistrationDocumentId === deleteTarget)?.fileName ?? ''}” sẽ bị xóa khỏi hồ sơ.`}
        confirmLabel="Xóa"
        busy={action.pending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void deleteDocument()}
      />
    </div>
  );
}
