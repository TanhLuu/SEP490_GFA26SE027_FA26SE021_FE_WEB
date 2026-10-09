import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
} from '@/features/community/components/CommunityUi';
import { useBusinessCommunity } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { CompanyName } from '../../components/NetworkingUi';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import type {
  CompanyView,
  ConnectionView,
  IntroductionView,
  InteractionKind,
  InvitationView,
  SavedOpportunityView,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  connectionStatus,
  introductionStatus,
  invitationStatus,
  shortId,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

const crumbs = (label: string) => [{ label: 'Giao thương', to: networkingPaths.home }, { label }];

// ── Opportunity invitations ──────────────────────────────────────────────────────────────

/** `/business/networking/invitations`: association invitations to INVITED_ONLY opportunities. */
export function InvitationsPage() {
  const { companyId } = useOwnerScope();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.invitations(companyId, { page, pageSize: 20 }, signal),
    [companyId, page],
  );
  const invitations = useAsyncResource(loader);
  const replace = (next: InvitationView) =>
    invitations.setData((current) => ({
      ...(current ?? { items: [], page: 1, pageSize: 20, totalCount: 0 }),
      items: (current?.items ?? []).map((item) =>
        item.opportunityInvitationId === next.opportunityInvitationId ? next : item,
      ),
    }));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Lời mời tham gia cơ hội"
        description="Hiệp hội mời riêng doanh nghiệp của bạn tham gia cơ hội giao thương."
        breadcrumbs={crumbs('Lời mời')}
      />
      <Panel flush>
        <ResourceView resource={invitations} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={invitations.status === 'loading'}
              onPage={setPage}
              empty={{ icon: 'mail', title: 'Chưa có lời mời nào' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((invitation) => (
                    <li
                      key={invitation.opportunityInvitationId}
                      className="flex flex-col gap-3 px-5 py-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-body font-semibold text-fg">
                            Lời mời {shortId(invitation.opportunityInvitationId)}
                          </p>
                          <p className="text-caption text-fg-secondary">
                            Nhận lúc <When value={invitation.invitedAt} />
                            {invitation.respondedAt ? (
                              <>
                                {' '}
                                · Phản hồi <When value={invitation.respondedAt} />
                              </>
                            ) : null}
                          </p>
                        </div>
                        <StatusBadge {...invitationStatus(invitation.status)} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          className="text-primary underline"
                          to={networkingPaths.opportunity(invitation.tradeOpportunityId)}
                        >
                          Xem cơ hội
                        </Link>
                        {invitation.status === 'PENDING' ? (
                          <LifecycleActions
                            describe={describeB2B}
                            actions={[
                              {
                                key: 'accept',
                                label: 'Nhận lời',
                                variant: 'primary',
                                run: (signal) =>
                                  b2bOwnerApi.respondInvitation(
                                    companyId,
                                    invitation.opportunityInvitationId,
                                    true,
                                    signal,
                                  ),
                              },
                              {
                                key: 'decline',
                                label: 'Từ chối',
                                confirm: {
                                  title: 'Từ chối lời mời?',
                                  description: 'Bạn không thể đổi lại phản hồi sau khi từ chối.',
                                  confirmLabel: 'Từ chối',
                                  danger: true,
                                },
                                run: (signal) =>
                                  b2bOwnerApi.respondInvitation(
                                    companyId,
                                    invitation.opportunityInvitationId,
                                    false,
                                    signal,
                                  ),
                              },
                            ]}
                            onDone={(_, result) => replace(result as InvitationView)}
                          />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <p className="text-caption text-fg-muted">
        Cơ hội được mở trong hiệp hội đang chọn; nếu lời mời đến từ hiệp hội khác, hãy chọn hiệp hội
        đó ở phía trên để xem chi tiết.
      </p>
    </div>
  );
}

// ── Saved items ──────────────────────────────────────────────────────────────────────────

/** `/business/networking/saved`. */
export function SavedItemsPage() {
  const { companyId } = useOwnerScope();
  const [query, setQuery] = useState({ objectType: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.saved(
        companyId,
        { page: query.page, pageSize: 20, objectType: query.objectType },
        signal,
      ),
    [companyId, query],
  );
  const saved = useAsyncResource(loader);
  const remove = useSubmitAction((signal, item: SavedOpportunityView) =>
    b2bOwnerApi.unsave(companyId, item.savedOpportunityId, signal),
  );
  const [error, setError] = useState<string | null>(null);
  async function unsave(item: SavedOpportunityView) {
    setError(null);
    const outcome = await remove.run(item);
    if (outcome.status === 'success') saved.reload();
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Đã lưu" breadcrumbs={crumbs('Đã lưu')} />
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Loại"
            value={query.objectType}
            placeholder="Tất cả"
            options={[
              { value: 'BUSINESS_NEED', label: 'Nhu cầu kinh doanh' },
              { value: 'TRADE_OPPORTUNITY', label: 'Cơ hội giao thương' },
            ]}
            onChange={(event) => setQuery({ objectType: event.target.value, page: 1 })}
          />
        </div>
        {error ? (
          <div className="p-5 pb-0">
            <Alert tone="danger">{error}</Alert>
          </div>
        ) : null}
        <ResourceView resource={saved} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={saved.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'check', title: 'Chưa lưu mục nào' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li
                      key={item.savedOpportunityId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          className="text-body-lg font-semibold text-primary underline"
                          to={
                            item.objectType === 'BUSINESS_NEED'
                              ? networkingPaths.need(item.objectId)
                              : networkingPaths.opportunity(item.objectId)
                          }
                        >
                          {item.title}
                        </Link>
                        <p className="text-caption text-fg-secondary">
                          {item.objectType === 'BUSINESS_NEED'
                            ? 'Nhu cầu kinh doanh'
                            : 'Cơ hội giao thương'}{' '}
                          · Lưu lúc <When value={item.savedAt} />
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        disabled={remove.pending}
                        onClick={() => void unsave(item)}
                      >
                        Bỏ lưu
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

// ── Introductions ────────────────────────────────────────────────────────────────────────

const INTRODUCER_LABELS: Record<string, string> = {
  ASSOCIATION: 'Hiệp hội giới thiệu',
  BUSINESS: 'Doanh nghiệp giới thiệu',
  SYSTEM_SUGGESTION: 'Gợi ý hệ thống',
};

/** `/business/networking/introductions`: received/sent introductions and member referrals. */
export function IntroductionsPage() {
  const { companyId, tenantId } = useOwnerScope();
  const { associations } = useBusinessCommunity();
  const [query, setQuery] = useState({ status: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.introductions(
        companyId,
        { page: query.page, pageSize: 20, status: query.status },
        signal,
      ),
    [companyId, query],
  );
  const introductions = useAsyncResource(loader);
  const own = companyId.toLowerCase();
  const replace = (next: IntroductionView) =>
    introductions.setData((current) => ({
      ...(current ?? { items: [], page: 1, pageSize: 20, totalCount: 0 }),
      items: (current?.items ?? []).map((item) =>
        item.introductionId === next.introductionId ? next : item,
      ),
    }));
  /** The association that made an ASSOCIATION introduction is the connection context tenant. */
  const contextTenant = (item: IntroductionView) =>
    item.introducerType === 'ASSOCIATION' && item.introducerId
      ? (associations.find((a) => a.tenantId.toLowerCase() === item.introducerId?.toLowerCase())
          ?.tenantId ?? null)
      : tenantId;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Giới thiệu"
        description="Lời giới thiệu giữa doanh nghiệp từ hiệp hội hoặc từ doanh nghiệp hội viên."
        breadcrumbs={crumbs('Giới thiệu')}
      />
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Trạng thái"
            value={query.status}
            placeholder="Tất cả"
            options={(['SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const).map((value) => ({
              value,
              label: introductionStatus(value).label,
            }))}
            onChange={(event) => setQuery({ status: event.target.value, page: 1 })}
          />
        </div>
        <ResourceView resource={introductions} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={introductions.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'network', title: 'Chưa có lời giới thiệu nào' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => {
                    const recipient = item.toCompanyId.toLowerCase() === own;
                    const other = recipient ? item.fromCompanyId : item.toCompanyId;
                    const involved = recipient || item.fromCompanyId.toLowerCase() === own;
                    const contextTenantId = contextTenant(item);
                    return (
                      <li key={item.introductionId} className="flex flex-col gap-3 px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-body font-semibold text-fg">
                              <CompanyName
                                tenantId={tenantId}
                                companyId={item.fromCompanyId}
                                own={companyId}
                              />{' '}
                              →{' '}
                              <CompanyName
                                tenantId={tenantId}
                                companyId={item.toCompanyId}
                                own={companyId}
                              />
                            </p>
                            <p className="text-caption text-fg-secondary">
                              {INTRODUCER_LABELS[item.introducerType] ?? item.introducerType}
                              {item.introducerType === 'BUSINESS' &&
                              item.introducerId?.toLowerCase() === own
                                ? ' (bạn giới thiệu)'
                                : ''}{' '}
                              · <When value={item.createdAt} />
                            </p>
                          </div>
                          <StatusBadge {...introductionStatus(item.status)} />
                        </div>
                        {item.message ? (
                          <p className="whitespace-pre-line text-body text-fg-secondary">
                            {item.message}
                          </p>
                        ) : null}
                        {recipient && item.status === 'SENT' ? (
                          <LifecycleActions
                            describe={describeB2B}
                            actions={[
                              {
                                key: 'accept',
                                label: 'Nhận lời giới thiệu',
                                variant: 'primary',
                                run: (signal) =>
                                  b2bOwnerApi.respondIntroduction(
                                    companyId,
                                    item.introductionId,
                                    true,
                                    signal,
                                  ),
                              },
                              {
                                key: 'decline',
                                label: 'Từ chối',
                                run: (signal) =>
                                  b2bOwnerApi.respondIntroduction(
                                    companyId,
                                    item.introductionId,
                                    false,
                                    signal,
                                  ),
                              },
                            ]}
                            onDone={(_, result) => replace(result as IntroductionView)}
                          />
                        ) : null}
                        {involved && item.status === 'ACCEPTED' ? (
                          contextTenantId ? (
                            <IntroductionConnect
                              introduction={item}
                              targetCompanyId={other}
                              tenantId={contextTenantId}
                            />
                          ) : (
                            <p className="text-caption text-fg-secondary">
                              Lời giới thiệu thuộc hiệp hội khác; chọn hiệp hội đó để gửi lời mời
                              kết nối.
                            </p>
                          )
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <Panel
        title="Giới thiệu hai doanh nghiệp"
        description="Doanh nghiệp hội viên có thể giới thiệu hai doanh nghiệp trong cùng hiệp hội khi hiệp hội bật tính năng giới thiệu hội viên."
      >
        <SendIntroduction onSent={() => introductions.reload()} />
      </Panel>
    </div>
  );
}

function IntroductionConnect({
  introduction,
  targetCompanyId,
  tenantId,
}: {
  introduction: IntroductionView;
  targetCompanyId: string;
  tenantId: string;
}) {
  const { companyId } = useOwnerScope();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConnectionView | null>(null);
  const request = useSubmitAction((signal) =>
    b2bOwnerApi.requestConnection(
      companyId,
      {
        targetCompanyId,
        tenantId,
        sourceType: 'INTRODUCTION',
        sourceRefId: introduction.introductionId,
      },
      signal,
    ),
  );
  async function run() {
    setError(null);
    const outcome = await request.run();
    if (outcome.status === 'success') setResult(outcome.value);
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  if (result) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge {...connectionStatus(result.status)} />
        <Button
          variant="outline"
          onClick={() => void navigate(networkingPaths.connection(result.connectionId))}
        >
          Xem kết nối
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button variant="outline" loading={request.pending} onClick={() => void run()}>
          Gửi lời mời kết nối từ lời giới thiệu
        </Button>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

/** Pick a company from this owner's B2B directory (the only company list the Backend exposes to BO). */
function DirectoryPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CompanyView | null;
  onChange: (company: CompanyView | null) => void;
}) {
  const { tenantId } = useOwnerScope();
  const [draft, setDraft] = useState('');
  const [keyword, setKeyword] = useState<string | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) =>
      keyword === null
        ? Promise.resolve(null)
        : b2bOwnerApi.companies(tenantId, { page: 1, pageSize: 10, keyword }, signal),
    [tenantId, keyword],
  );
  const results = useAsyncResource(loader);
  if (value) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-body">
          {label}: <strong>{value.displayName}</strong>
        </span>
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Đổi
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <TextField
            label={label}
            value={draft}
            placeholder="Tìm trong danh bạ giao thương"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                setKeyword(draft.trim());
              }
            }}
          />
        </div>
        <Button type="button" variant="outline" onClick={() => setKeyword(draft.trim())}>
          Tìm
        </Button>
      </div>
      {results.status === 'error' ? (
        <Alert tone="danger">{b2bErrorMessage(results.error)}</Alert>
      ) : null}
      {results.data ? (
        results.data.items.length === 0 ? (
          <p className="text-caption text-fg-secondary">Không tìm thấy doanh nghiệp.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {results.data.items.map((company) => (
              <li key={company.companyId}>
                <button
                  type="button"
                  className="text-primary underline"
                  onClick={() => onChange(company)}
                >
                  {company.displayName}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

function SendIntroduction({ onSent }: { onSent: () => void }) {
  const { companyId, tenantId } = useOwnerScope();
  const [from, setFrom] = useState<CompanyView | null>(null);
  const [fromSelf, setFromSelf] = useState(true);
  const [to, setTo] = useState<CompanyView | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const send = useSubmitAction((signal, fromCompanyId: string, toCompanyId: string) =>
    b2bOwnerApi.sendIntroduction(
      companyId,
      { tenantId, fromCompanyId, toCompanyId, message: message.trim() || null },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setDone(false);
    const fromId = fromSelf ? companyId : from?.companyId;
    if (!fromId || !to) {
      setError('Chọn đủ hai doanh nghiệp.');
      return;
    }
    if (fromId.toLowerCase() === to.companyId.toLowerCase()) {
      setError('Hai doanh nghiệp phải khác nhau.');
      return;
    }
    const outcome = await send.run(fromId, to.companyId);
    if (outcome.status === 'success') {
      setDone(true);
      setTo(null);
      setFrom(null);
      setMessage('');
      onSent();
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
    }
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <SelectField
        label="Bên được giới thiệu"
        value={fromSelf ? 'self' : 'other'}
        options={[
          { value: 'self', label: 'Doanh nghiệp của tôi' },
          { value: 'other', label: 'Một doanh nghiệp khác trong danh bạ' },
        ]}
        onChange={(event) => setFromSelf(event.target.value === 'self')}
      />
      {fromSelf ? null : (
        <DirectoryPicker label="Doanh nghiệp được giới thiệu" value={from} onChange={setFrom} />
      )}
      <DirectoryPicker label="Giới thiệu tới" value={to} onChange={setTo} />
      <TextAreaField
        label="Lời nhắn (không bắt buộc)"
        rows={3}
        maxLength={4000}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {done ? <Alert tone="success">Đã gửi lời giới thiệu.</Alert> : null}
      <div>
        <Button type="submit" loading={send.pending}>
          Gửi lời giới thiệu
        </Button>
      </div>
    </form>
  );
}

// ── Interaction history ──────────────────────────────────────────────────────────────────

const KIND_LABELS: Record<InteractionKind, string> = {
  INTRODUCTION: 'Lời giới thiệu',
  CONNECTION_REQUEST: 'Yêu cầu kết nối',
  CONNECTION_CONTEXT: 'Bối cảnh kết nối',
  CONNECTION_TRANSITION: 'Thay đổi trạng thái kết nối',
  MEETING_EVENT: 'Lịch hẹn',
  CONNECTION_OUTCOME: 'Kết quả kết nối',
  OUTCOME_CONFIRMATION: 'Phản hồi kết quả',
};

/** `/business/networking/history`: the Company's own B2B activity timeline (metadata only). */
export function InteractionHistoryPage() {
  const { companyId } = useOwnerScope();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.interactions(companyId, { page, pageSize: 20 }, signal),
    [companyId, page],
  );
  const history = useAsyncResource(loader);
  const linkFor = (kind: InteractionKind, resourceId: string) => {
    if (kind === 'MEETING_EVENT') return networkingPaths.meeting(resourceId);
    if (
      kind === 'CONNECTION_REQUEST' ||
      kind === 'CONNECTION_CONTEXT' ||
      kind === 'CONNECTION_TRANSITION'
    )
      return networkingPaths.connection(resourceId);
    if (kind === 'INTRODUCTION') return networkingPaths.introductions;
    return null;
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Lịch sử giao thương" breadcrumbs={crumbs('Lịch sử')} />
      <Panel flush>
        <ResourceView resource={history} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={history.status === 'loading'}
              onPage={setPage}
              empty={{ icon: 'network', title: 'Chưa có hoạt động giao thương' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((entry) => {
                    const to = linkFor(entry.kind, entry.resourceId);
                    return (
                      <li
                        key={`${entry.kind}-${entry.entryId}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div>
                          <p className="text-body font-medium text-fg">
                            {KIND_LABELS[entry.kind] ?? entry.kind}
                            {entry.status ? ` · ${entry.status}` : ''}
                          </p>
                          <p className="text-caption text-fg-secondary">
                            <When value={entry.occurredAt} />
                          </p>
                        </div>
                        {to ? (
                          <Link className={buttonClassName('ghost')} to={to}>
                            Mở
                          </Link>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}
