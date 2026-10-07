import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  buttonClassName,
  ConfirmDialog,
  DetailList,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
  TextAreaField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import {
  DocumentList,
  InformationRequestList,
  RegistrationFieldsView,
  RegistrationHistoryView,
} from '../components/RegistrationViews';
import type { ApprovalResult, AssociationRegistration } from '../model/contracts';
import { registrationStatus, subscriptionStatus, tenantStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

type Dialog = 'start' | 'request' | 'reject' | 'approve' | null;

/** `/admin/association-registrations/:id`: review a registration with the exact Platform rules. */
export function RegistrationReviewPage() {
  const { id = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminRegistration(id, signal),
    [id],
  );
  const registration = useAsyncResource(loader);
  const action = useResourceAction(registration.reload);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState('');
  const [textError, setTextError] = useState<string | undefined>();
  const [approval, setApproval] = useState<ApprovalResult | null>(null);

  const data = registration.data;

  function open(next: Dialog) {
    setText('');
    setTextError(undefined);
    setDialog(next);
  }

  const applyResult = (value: AssociationRegistration) => registration.setData(() => value);

  async function confirm() {
    if (dialog === 'request' || dialog === 'reject') {
      if (!text.trim()) {
        setTextError(
          dialog === 'request' ? 'Vui lòng nhập nội dung yêu cầu.' : 'Vui lòng nhập lý do từ chối.',
        );
        return;
      }
    }
    const message = text.trim();
    if (dialog === 'start') {
      await action.execute((signal) => platformApi.startReview(id, signal), {
        success: 'Đã chuyển hồ sơ sang xét duyệt.',
        onSuccess: applyResult,
        reloadOnSuccess: false,
      });
    } else if (dialog === 'request') {
      await action.execute((signal) => platformApi.requestInformation(id, message, signal), {
        success: 'Đã gửi yêu cầu bổ sung thông tin cho người đăng ký.',
        onSuccess: applyResult,
        reloadOnSuccess: false,
      });
    } else if (dialog === 'reject') {
      await action.execute((signal) => platformApi.rejectRegistration(id, message, signal), {
        success: 'Đã từ chối hồ sơ.',
        onSuccess: applyResult,
        reloadOnSuccess: false,
      });
    } else if (dialog === 'approve') {
      // The response may be lost after the approval committed: the hook then reloads and never
      // repeats the request (a duplicate approve answers 409 anyway).
      await action.execute((signal) => platformApi.approveRegistration(id, signal), {
        success: 'Đã phê duyệt hồ sơ. Hiệp hội được tạo ở trạng thái chờ thanh toán kỳ đầu.',
        onSuccess: setApproval,
      });
    }
    setDialog(null);
  }

  if (registration.status === 'error' && !data) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <Panel flush>
          <ErrorBlock
            error={registration.error}
            message={platformErrorMessage(registration.error, {
              notFound: 'Không tìm thấy hồ sơ.',
            })}
            onRetry={registration.reload}
          />
        </Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }

  const status = registrationStatus(data.status);
  const hasOpenRequest = data.informationRequests.some((request) => request.status === 'OPEN');
  const underReview = data.status === 'UNDER_REVIEW';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title={data.legalName}
        meta={<StatusBadge label={status.label} tone={status.tone} />}
        breadcrumbs={[
          { label: 'Hồ sơ hiệp hội', to: platformPaths.registrations },
          { label: data.shortName ?? data.legalName },
        ]}
        actions={
          <>
            {data.status === 'SUBMITTED' ? (
              <Button onClick={() => open('start')}>Bắt đầu xét duyệt</Button>
            ) : null}
            {underReview ? (
              <>
                <Button variant="outline" disabled={hasOpenRequest} onClick={() => open('request')}>
                  Yêu cầu bổ sung
                </Button>
                <Button variant="danger" disabled={hasOpenRequest} onClick={() => open('reject')}>
                  Từ chối
                </Button>
                <Button disabled={hasOpenRequest} onClick={() => open('approve')}>
                  Phê duyệt
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      {underReview && hasOpenRequest ? (
        <Alert tone="info">
          Đang có yêu cầu bổ sung chờ người đăng ký phản hồi. Phê duyệt, từ chối hoặc yêu cầu mới
          chỉ thực hiện được khi không còn yêu cầu nào đang mở.
        </Alert>
      ) : null}
      {data.status === 'NEED_MORE_INFO' ? (
        <Alert tone="info">
          Hồ sơ đang chờ người đăng ký bổ sung. Hồ sơ sẽ trở về trạng thái “Đã nộp” khi họ phản hồi.
        </Alert>
      ) : null}
      {data.status === 'REJECTED' && data.rejectionReason ? (
        <Alert tone="danger" title="Lý do từ chối">
          <span className="whitespace-pre-line">{data.rejectionReason}</span>
        </Alert>
      ) : null}

      {approval ? (
        <Panel title="Kết quả phê duyệt">
          <DetailList
            items={[
              { label: 'Mã hiệp hội', value: approval.tenant.tenantCode },
              {
                label: 'Trạng thái hiệp hội',
                value: <StatusBadge {...tenantStatus(approval.tenant.status)} />,
              },
              {
                label: 'Kỳ đăng ký đầu',
                value: <StatusBadge {...subscriptionStatus(approval.subscription.status)} />,
              },
              { label: 'Phê duyệt lúc', value: formatDateTime(approval.approvedAt) },
            ]}
          />
          <p className="text-body text-fg-secondary">
            Hiệp hội chỉ hoạt động sau khi người đăng ký thanh toán kỳ đầu và hệ thống thanh toán
            xác nhận giao dịch.
          </p>
        </Panel>
      ) : null}
      {data.approvedTenantId ? (
        <Alert
          tone="success"
          action={
            <Link
              to={platformPaths.tenant(data.approvedTenantId)}
              className={buttonClassName('outline')}
            >
              Xem hiệp hội đã tạo
            </Link>
          }
        >
          Hồ sơ đã được phê duyệt
          {data.reviewedAt ? ` lúc ${formatDateTime(data.reviewedAt)}` : ''}.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Thông tin hồ sơ">
            <RegistrationFieldsView registration={data} />
          </Panel>
          <Panel
            title="Tài liệu"
            description="Chỉ có thông tin mô tả tài liệu; hệ thống chưa lưu trữ hoặc cho tải tệp."
          >
            <DocumentList documents={data.documents} />
          </Panel>
          <Panel title="Yêu cầu bổ sung thông tin">
            <InformationRequestList requests={data.informationRequests} />
          </Panel>
        </div>
        <Panel title="Lịch sử">
          <RegistrationHistoryView registration={data} />
        </Panel>
      </div>

      <ConfirmDialog
        open={dialog === 'start'}
        title="Bắt đầu xét duyệt?"
        description="Hồ sơ sẽ chuyển sang trạng thái “Đang xét duyệt”."
        confirmLabel="Bắt đầu"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      />
      <ConfirmDialog
        open={dialog === 'request'}
        title="Yêu cầu bổ sung thông tin"
        description="Người đăng ký sẽ thấy nội dung này và có thể chỉnh sửa hồ sơ trước khi phản hồi."
        confirmLabel="Gửi yêu cầu"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      >
        <TextAreaField
          label="Nội dung yêu cầu"
          name="requestMessage"
          required
          rows={4}
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={textError}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'reject'}
        title={`Từ chối hồ sơ “${data.legalName}”?`}
        description="Quyết định từ chối là cuối cùng; người đăng ký sẽ thấy lý do."
        confirmLabel="Từ chối hồ sơ"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      >
        <TextAreaField
          label="Lý do từ chối"
          name="rejectReason"
          required
          rows={4}
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={textError}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'approve'}
        title={`Phê duyệt hồ sơ “${data.legalName}”?`}
        description="Hệ thống sẽ tạo hiệp hội ở trạng thái chờ thanh toán, kỳ đăng ký đầu theo gói đã chọn và hóa đơn kỳ đầu. Không thể hoàn tác."
        confirmLabel="Phê duyệt"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => void confirm()}
      />
    </div>
  );
}
