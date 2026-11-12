import { useState } from 'react';

import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { text, version, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog, StatusBadge, TextAreaField } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';

import { ownerVerificationApi, adminCompanyApi } from '../api/companyApi';
import { registrationFields } from '../model/companyContracts';
import { companyFieldError } from '../model/companyProfileValidation';
import {
  formatDate,
  formatDay,
  historyFieldLabels,
  publicSettingsChange,
  isOpen,
  list,
  kindLabels,
  statusLabels,
  statusTones,
  verificationFailureMessage,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';

import type { useVerificationCases } from '../model/useVerificationCases';
import {
  type DocumentTypeOption,
  type PendingFile,
  ChangeRequestForm,
} from './VerificationChangeRequestForm';
import { OwnerCaseCard } from './VerificationOwnerCase';
import { caseOf } from '../model/verificationCase';

/** Header notice while the platform waits for documents or reviews a change request. */
export function VerificationBanner({ cases }: { cases: Row[] }) {
  const reverification = cases.find(
    (view) =>
      text(caseOf(view), 'kind') === 'REVERIFICATION' && isOpen(text(caseOf(view), 'status')),
  );
  const change = cases.find(
    (view) =>
      text(caseOf(view), 'kind') === 'CHANGE_REQUEST' && isOpen(text(caseOf(view), 'status')),
  );
  if (!reverification && !change) return null;
  const pending = change ? (text(caseOf(change), 'status') as VerificationStatus) : null;
  const link = (
    <Link className="font-semibold text-primary underline" to="?section=verification">
      Mở hồ sơ xác minh
    </Link>
  );
  if (reverification) {
    const item = caseOf(reverification);
    const waiting = text(item, 'status') === 'AWAITING_OWNER';
    return (
      <Alert
        tone={reverification.overdue === true ? 'danger' : 'warning'}
        title="Yêu cầu xác minh lại"
      >
        {waiting
          ? `Quản trị nền tảng yêu cầu nộp lại giấy tờ trước ${formatDate(item.dueAt)}.`
          : 'Hồ sơ xác minh lại đã được nộp và đang chờ quản trị nền tảng xem xét.'}{' '}
        {link}
      </Alert>
    );
  }
  return (
    <Alert tone="info" title="Yêu cầu thay đổi thông tin">
      {pending ? statusLabels[pending] : ''}. Thông tin hiện tại được giữ nguyên cho đến khi được
      duyệt. {link}
    </Alert>
  );
}

/** Description is the only free text value; the stored logo reference is preserved. */
export function FreeProfileForm({
  company,
  busy,
  onSave,
}: {
  company: Row;
  busy: boolean;
  onSave: (values: Row) => Promise<void> | void;
}) {
  const [description, setDescription] = useState(text(company, 'description'));
  const [error, setError] = useState('');
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        const field = registrationFields.find((x) => x.key === 'description');
        const invalid = field ? companyFieldError(field, description) : undefined;
        setError(invalid ?? '');
        if (invalid || busy) return;
        void onSave({
          description: description.trim(),
          logoObjectKey: text(company, 'logoObjectKey') || null,
          version: version(company),
        });
      }}
    >
      <Alert tone="info">
        Tên, mã số thuế, thông tin liên hệ và ngày thành lập được quản trị nền tảng xác minh. Muốn
        thay đổi, hãy gửi yêu cầu ở mục “Xác minh & thay đổi”.
      </Alert>
      <TextAreaField
        label="Giới thiệu"
        required
        rows={6}
        maxLength={4000}
        value={description}
        error={error}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Button type="submit" loading={busy}>
        Lưu giới thiệu
      </Button>
    </form>
  );
}

/** Applied profile changes of a company, read by its owner or by Super Admin. */
export function ProfileChangeList({
  companyId,
  admin = false,
}: {
  companyId: string;
  admin?: boolean;
}) {
  const resource = useResource<Row[]>(
    (signal) =>
      admin
        ? adminCompanyApi.profileChanges(companyId, signal)
        : ownerVerificationApi.profileChanges(companyId, signal),
    [companyId, admin],
  );
  const items = list(resource.data);
  const show = (field: string, value: string) =>
    field === 'FOUNDED_DATE' && value ? formatDay(value) : value || '—';
  return (
    <>
      <ResourceFeedback {...resource} />
      {items.length === 0 && !resource.loading ? (
        <p className="text-body text-fg-secondary">Chưa có thay đổi nào được ghi nhận.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((change) => (
            <li key={text(change, 'changeId')} className="py-3 text-body break-words">
              <p className="font-medium">
                {historyFieldLabels[text(change, 'field')] ?? text(change, 'field')}
                <span className="text-caption font-normal text-fg-secondary">
                  {' '}
                  · {formatDate(change.changedAt)} ·{' '}
                  {text(change, 'source') === 'CASE_APPROVED'
                    ? 'Đã được nền tảng duyệt'
                    : 'Doanh nghiệp tự cập nhật'}
                </span>
              </p>
              {text(change, 'field') === 'DESCRIPTION' ? (
                <p className="text-caption text-fg-secondary">
                  Nội dung giới thiệu đã được cập nhật.
                </p>
              ) : text(change, 'field') === 'PUBLIC_SETTINGS' ? (
                <p className="text-caption text-fg-secondary">
                  {publicSettingsChange(text(change, 'oldValue'), text(change, 'newValue'))}
                </p>
              ) : (
                <p className="text-caption text-fg-secondary">
                  {show(text(change, 'field'), text(change, 'oldValue'))} →{' '}
                  {show(text(change, 'field'), text(change, 'newValue'))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** "Xác minh & thay đổi" section of the owner's company page. */
export function OwnerVerificationSection({
  companyId,
  company,
  resource,
}: {
  companyId: string;
  company: Row;
  resource: ReturnType<typeof useVerificationCases>;
}) {
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null,
  );
  const documentTypes = useResource<DocumentTypeOption[]>(
    creating
      ? (signal) => ownerVerificationApi.documentTypes<DocumentTypeOption[]>(companyId, signal)
      : null,
    [companyId, creating],
  );

  async function createRequest(values: Row, files: PendingFile[], send: boolean) {
    setSending(true);
    setOutcome(null);
    let caseId = '';
    try {
      const created = await ownerVerificationApi.createChangeRequest(companyId, values);
      caseId = text(caseOf(created), 'caseId');
      let current = version(caseOf(created));
      for (const item of files) {
        const form = new FormData();
        form.set('version', String(current));
        form.set('documentType', item.type);
        form.set('file', item.file);
        await ownerVerificationApi.uploadDocument(companyId, caseId, form, {
          replayOnUnauthorized: false,
        });
        // Each upload advances the request's version; read it back before the next step.
        current = version(caseOf(await ownerVerificationApi.get(companyId, caseId)));
      }
      if (send) {
        await ownerVerificationApi.act(companyId, caseId, 'submit', current);
      }
      setCreating(false);
      setOutcome({
        tone: 'success',
        message: send
          ? 'Đã gửi yêu cầu. Quản trị nền tảng sẽ xem xét và phản hồi tại đây.'
          : 'Đã lưu nháp. Yêu cầu chỉ được xem xét sau khi bạn bấm “Gửi duyệt”.',
      });
    } catch (cause) {
      const message = verificationFailureMessage(normalizeError(cause).code);
      if (caseId) {
        // The request exists as a draft; the owner finishes it from its card.
        setCreating(false);
        setOutcome({
          tone: 'danger',
          message: `Yêu cầu đã được lưu nháp nhưng chưa gửi được: ${message} Kiểm tra lại bên dưới rồi bấm “Gửi duyệt”.`,
        });
      } else {
        setOutcome({ tone: 'danger', message });
      }
    } finally {
      setSending(false);
      resource.reload();
    }
  }
  const cases = list(resource.data);
  const open = cases.filter((view) => isOpen(text(caseOf(view), 'status')));
  const closed = cases.filter((view) => !isOpen(text(caseOf(view), 'status')));
  const hasOpenChange = open.some((view) => text(caseOf(view), 'kind') === 'CHANGE_REQUEST');
  const active = text(company, 'status') === 'ACTIVE';
  return (
    <div className="space-y-6">
      <ResourceFeedback {...resource} message={verificationFailureMessage(resource.error?.code)} />
      {outcome && !creating ? <Alert tone={outcome.tone}>{outcome.message}</Alert> : null}
      <RecordPanel title="Thay đổi thông tin đã xác minh">
        <p className="text-body text-fg-secondary">
          Tên pháp lý, mã số thuế, tên hiển thị, thông tin liên hệ và ngày thành lập chỉ thay đổi
          sau khi quản trị nền tảng duyệt. Mỗi doanh nghiệp có tối đa một yêu cầu đang xử lý.
        </p>
        <Button
          className="mt-4"
          disabled={!resource.writable || hasOpenChange || !active}
          onClick={() => setCreating(true)}
        >
          Yêu cầu thay đổi thông tin
        </Button>
        {!active ? (
          <p className="mt-2 text-caption text-fg-secondary">
            Doanh nghiệp đang bị đình chỉ nên chưa thể gửi yêu cầu thay đổi.
          </p>
        ) : null}
      </RecordPanel>
      {open.map((view) => (
        <OwnerCaseCard
          key={text(caseOf(view), 'caseId')}
          view={view}
          company={company}
          companyId={companyId}
          busy={resource.busy || !resource.writable}
          mutate={resource.mutate}
          reload={resource.reload}
        />
      ))}
      {closed.length ? (
        <RecordPanel title="Hồ sơ đã đóng">
          <ul className="divide-y divide-border">
            {closed.map((view) => {
              const item = caseOf(view);
              const status = text(item, 'status') as VerificationStatus;
              return (
                <li key={text(item, 'caseId')} className="py-3">
                  <p className="flex flex-wrap items-center gap-3 font-medium">
                    {kindLabels[text(item, 'kind') as VerificationKind]}
                    <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
                    <span className="text-caption font-normal text-fg-secondary">
                      {formatDate(item.updatedAt)}
                    </span>
                  </p>
                  {text(item, 'decisionReason') ? (
                    <p className="mt-1 text-caption text-fg-secondary">
                      {text(item, 'decisionReason')}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </RecordPanel>
      ) : null}
      <RecordPanel title="Lịch sử thay đổi hồ sơ">
        <ProfileChangeList companyId={companyId} />
      </RecordPanel>
      <FormDialog
        open={creating}
        title="Yêu cầu thay đổi thông tin"
        size="xl"
        busy={sending}
        dismissOnBackdrop={false}
        onClose={() => setCreating(false)}
      >
        <ChangeRequestForm
          company={company}
          busy={sending}
          documentTypes={Array.isArray(documentTypes.data) ? documentTypes.data : []}
          onSave={createRequest}
        />
        {outcome?.tone === 'danger' ? <Alert tone="danger">{outcome.message}</Alert> : null}
      </FormDialog>
    </div>
  );
}
