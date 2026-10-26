import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ErrorBlock,
  LoadingBlock,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { supportRoutingApi, type SupportSender } from '../api/supportRoutingApi';
import type { SupportCategoryOption } from '../model/supportRouting';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';

function RelatedPicker({
  owner,
  issue,
  recipient,
  value,
  onChange,
}: {
  owner: SupportSender;
  issue: SupportCategoryOption;
  recipient: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [page, setPage] = useState(1);
  const load = useCallback(
    (signal: AbortSignal) =>
      supportRoutingApi.targets(owner, issue.code, recipient || null, page, signal),
    [owner, issue.code, recipient, page],
  );
  const targets = useAsyncResource(load);
  const options = targets.data?.items ?? [];
  return (
    <div className="space-y-2">
      <SelectField
        label="Dữ liệu liên quan"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        options={[
          { value: '', label: 'Không xác định được / chưa có bản ghi' },
          ...(value && !options.some((x) => x.id === value)
            ? [{ value, label: 'Bản ghi đã chọn từ màn hình gặp vấn đề' }]
            : []),
          ...options.map((item) => ({ value: item.id, label: item.label })),
        ]}
      />
      {targets.status === 'loading' ? (
        <p className="text-caption text-fg-secondary">Đang tải dữ liệu liên quan…</p>
      ) : null}
      {targets.status === 'error' ? (
        <Alert tone="warning">
          Chưa tải được dữ liệu liên quan. Bạn có thể gửi yêu cầu không gắn bản ghi, hoặc{' '}
          <Button variant="ghost" onClick={targets.reload}>
            Thử lại
          </Button>
          .
        </Alert>
      ) : null}
      <div className="flex items-center gap-3">
        {page > 1 ? (
          <Button variant="ghost" onClick={() => setPage(page - 1)}>
            Trang trước
          </Button>
        ) : null}
        {targets.data?.hasMore ? (
          <Button variant="ghost" onClick={() => setPage(page + 1)}>
            Xem thêm dữ liệu
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function SupportCreateForm({
  owner,
  requestPath,
  onCreated,
}: {
  owner: SupportSender;
  requestPath: (id: string) => string;
  onCreated: () => void;
}) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [category, setCategory] = useState(query.get('issue') ?? '');
  const [recipient, setRecipient] = useState(query.get('associationId') ?? '');
  const [related, setRelated] = useState(query.get('relatedId') ?? '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  const [error, setError] = useState('');
  const loadOptions = useCallback(
    (signal: AbortSignal) => supportRoutingApi.options(owner, signal),
    [owner],
  );
  const options = useAsyncResource(loadOptions);
  const loadRecipients = useCallback(
    (signal: AbortSignal) =>
      owner.kind === 'company'
        ? platformApi.companySupportRecipients(owner.id, signal)
        : Promise.resolve([]),
    [owner],
  );
  const recipients = useAsyncResource(loadRecipients);
  const action = useResourceAction(onCreated);
  const issue = options.data?.find((item) => item.code === category);
  const association = issue?.channel === 'BUSINESS_TO_AA';
  const selectedRecipient = association ? recipient : '';
  const externalTarget =
    issue && !['NONE', 'ACCOUNT', 'TENANT', 'COMPANY'].includes(issue.objectType);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue) {
      setError('Vui lòng chọn loại vấn đề.');
      return;
    }
    if (association && !recipients.data?.some((item) => item.tenantId === recipient)) {
      setError('Vui lòng chọn hiệp hội chịu trách nhiệm.');
      return;
    }
    if (!subject.trim() || !description.trim()) {
      setError('Vui lòng nhập tiêu đề và mô tả.');
      return;
    }
    if (subject.trim().length > 200 || description.trim().length > 8000) {
      setError('Tiêu đề tối đa 200 ký tự, mô tả tối đa 8.000 ký tự.');
      return;
    }
    setError('');
    const body = {
      category: issue.code,
      subject: subject.trim(),
      description: description.trim(),
      recipientTenantId: selectedRecipient || null,
      relatedObjectId: externalTarget ? related || null : null,
      sourceScreen: query.get('source')?.slice(0, 200) || null,
      occurredAt: occurredAt ? new Date(occurredAt).toISOString() : null,
    };
    const result = await action.execute(
      (signal) =>
        owner.kind === 'tenant'
          ? platformApi.createSupportRequest(owner.id, body, signal)
          : platformApi.createCompanySupportRequest(owner.id, body, signal),
      { success: 'Đã gửi yêu cầu hỗ trợ.' },
    );
    if (result) void navigate(requestPath(result.supportRequestId));
  }

  return (
    <Panel title="Gửi yêu cầu mới">
      <ActionFeedbackAlert feedback={action.feedback} />
      {options.status === 'error' ? (
        <ErrorBlock error={options.error} onRetry={options.reload} />
      ) : !options.data ? (
        <LoadingBlock rows={2} />
      ) : (
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <SelectField
            label="Loại vấn đề"
            required
            value={category}
            disabled={action.pending}
            onChange={(event) => {
              setCategory(event.target.value);
              setRelated('');
              setError('');
            }}
            options={[
              { value: '', label: 'Chọn vấn đề cần hỗ trợ' },
              ...options.data.map((item) => ({ value: item.code, label: item.label })),
            ]}
          />
          {association ? (
            <>
              <SelectField
                label="Hiệp hội chịu trách nhiệm"
                required
                value={recipient}
                disabled={action.pending}
                onChange={(event) => {
                  setRecipient(event.target.value);
                  setRelated('');
                }}
                options={[
                  { value: '', label: 'Chọn hiệp hội liên quan' },
                  ...(recipients.data ?? []).map((item) => ({
                    value: item.tenantId,
                    label: item.displayName,
                  })),
                ]}
              />
              {recipients.status === 'loading' ? <p>Đang tải các hiệp hội liên quan…</p> : null}
              {recipients.status === 'error' ? (
                <ErrorBlock error={recipients.error} onRetry={recipients.reload} />
              ) : null}
              {recipients.status === 'success' && recipients.data.length === 0 ? (
                <Alert>
                  Doanh nghiệp chưa có hồ sơ gia nhập hoặc lịch sử hội viên với hiệp hội để gửi loại
                  yêu cầu này.
                </Alert>
              ) : null}
            </>
          ) : null}
          {issue ? (
            <Alert>
              Nơi nhận:{' '}
              <strong>
                {association
                  ? recipients.data?.find((item) => item.tenantId === recipient)?.displayName ||
                    'Hiệp hội được chọn'
                  : 'BizConnect — Quản trị nền tảng'}
              </strong>
              . Loại vấn đề quyết định bên chịu trách nhiệm xử lý.
            </Alert>
          ) : null}
          {externalTarget && (!association || recipient) ? (
            <RelatedPicker
              key={`${category}:${selectedRecipient}`}
              owner={owner}
              issue={issue}
              recipient={selectedRecipient}
              value={related}
              onChange={setRelated}
            />
          ) : null}
          {query.get('source') ? (
            <p className="text-caption text-fg-secondary">
              Màn hình phát sinh: {query.get('source')}
            </p>
          ) : null}
          <TextField
            label="Tiêu đề"
            required
            maxLength={200}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
          <TextAreaField
            label="Mô tả"
            required
            maxLength={8000}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <TextField
            label="Thời điểm gặp vấn đề (nếu nhớ)"
            type="datetime-local"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
          />
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div>
            <Button
              type="submit"
              loading={action.pending}
              disabled={
                !issue ||
                (association && !recipients.data?.some((item) => item.tenantId === recipient))
              }
            >
              Gửi yêu cầu
            </Button>
          </div>
        </form>
      )}
    </Panel>
  );
}
