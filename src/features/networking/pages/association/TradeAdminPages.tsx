import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { CompanyLookupItem } from '@/features/community/api/lookupApi';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '@/features/community/components/CommunityUi';
import { CompanySearch } from '@/features/community/components/CompanySearch';
import { fromLocalInput, toLocalInput } from '@/features/community/model/dateTime';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  CheckboxField,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bAssociationApi } from '../../api/b2bApi';
import { describeB2B } from '../../model/ownerScope';
import {
  OPPORTUNITY_SOURCE_TYPES,
  OPPORTUNITY_STATUSES,
  OPPORTUNITY_VISIBILITIES,
  REQUIREMENT_TYPES,
  type OpportunitySourceType,
  type OpportunityVisibility,
  type RequirementInput,
  type TradeOpportunityInput,
  type TradeOpportunityView,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  invitationStatus,
  opportunityStatus,
  OPPORTUNITY_VISIBILITY_LABELS,
  REQUIREMENT_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '../../model/b2bModel';
import { B2B_PERMISSIONS } from '../../model/b2bPermissions';
import { tradeAdminPaths } from '../../networkingPaths';
import { OpportunitySummary } from '../../components/OpportunitySummary';

const crumbs = (label: string, trail: { label: string; to?: string }[] = []) => [
  { label: 'Xúc tiến thương mại', to: tradeAdminPaths.opportunities },
  ...trail,
  { label },
];

/** `/association/trade/opportunities`: the association's trade opportunities in every status. */
export function OpportunityManagementPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [query, setQuery] = useState({ status: '', keyword: '', page: 1 });
  const [draft, setDraft] = useState('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bAssociationApi.managedOpportunities(
        tenantId,
        { page: query.page, pageSize: 20, status: query.status, keyword: query.keyword },
        signal,
      ),
    [tenantId, query],
  );
  const opportunities = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cơ hội giao thương"
        description="Công bố cơ hội từ người mua, hội chợ, tổ chức đối tác cho hội viên hoặc mời riêng doanh nghiệp."
        breadcrumbs={[{ label: 'Xúc tiến thương mại' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {allows(B2B_PERMISSIONS.introduction) ? (
              <Link className={buttonClassName('outline')} to={tradeAdminPaths.introductions}>
                Giới thiệu doanh nghiệp
              </Link>
            ) : null}
            <Link className={buttonClassName('primary')} to={tradeAdminPaths.newOpportunity}>
              Tạo cơ hội
            </Link>
          </div>
        }
      />
      <Panel flush>
        <form
          noValidate
          className="flex flex-wrap items-end gap-3 p-5 pb-0"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery((current) => ({ ...current, keyword: draft.trim(), page: 1 }));
          }}
        >
          <div className="min-w-60 flex-1">
            <TextField
              label="Từ khóa"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <div className="w-52">
            <SelectField
              label="Trạng thái"
              value={query.status}
              placeholder="Tất cả"
              options={OPPORTUNITY_STATUSES.map((value) => ({
                value,
                label: opportunityStatus(value).label,
              }))}
              onChange={(event) =>
                setQuery((current) => ({ ...current, status: event.target.value, page: 1 }))
              }
            />
          </div>
          <Button type="submit" variant="outline">
            Tìm
          </Button>
        </form>
        <ResourceView resource={opportunities} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={opportunities.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'compass', title: 'Chưa có cơ hội giao thương' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li
                      key={item.tradeOpportunityId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{item.title}</p>
                        <p className="text-caption text-fg-secondary">
                          {SOURCE_TYPE_LABELS[item.sourceType] ?? item.sourceType} ·{' '}
                          {OPPORTUNITY_VISIBILITY_LABELS[item.visibility] ?? item.visibility} · Cập
                          nhật <When value={item.updatedAt} />
                        </p>
                      </div>
                      <StatusBadge {...opportunityStatus(item.status)} />
                      <Link
                        className={buttonClassName('outline')}
                        to={tradeAdminPaths.opportunity(item.tradeOpportunityId)}
                      >
                        Quản lý
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <SentInvitations />
    </div>
  );
}

function opportunityActions(tenantId: string, item: TradeOpportunityView): LifecycleAction[] {
  const run = (command: 'open' | 'close' | 'cancel') => (signal: AbortSignal) =>
    b2bAssociationApi.transitionOpportunity(tenantId, item.tradeOpportunityId, command, signal);
  const actions: LifecycleAction[] = [];
  if (item.status === 'DRAFT') {
    actions.push({
      key: 'open',
      label: 'Mở cơ hội',
      variant: 'primary',
      confirm: {
        title: 'Mở cơ hội cho hội viên?',
        description:
          item.visibility === 'MEMBERS_ONLY'
            ? 'Hội viên đang hoạt động của hiệp hội sẽ nhìn thấy cơ hội này.'
            : 'Chỉ doanh nghiệp được mời mới nhìn thấy cơ hội này.',
        confirmLabel: 'Mở cơ hội',
      },
      run: run('open'),
    });
  }
  if (item.status === 'OPEN') {
    actions.push({
      key: 'close',
      label: 'Đóng cơ hội',
      confirm: {
        title: 'Đóng cơ hội?',
        description: 'Cơ hội đã đóng không thể mở lại.',
        confirmLabel: 'Đóng',
      },
      run: run('close'),
    });
  }
  if (item.status === 'DRAFT' || item.status === 'OPEN') {
    actions.push({
      key: 'cancel',
      label: 'Hủy cơ hội',
      variant: 'danger',
      confirm: {
        title: 'Hủy cơ hội?',
        description: 'Cơ hội đã hủy không thể khôi phục.',
        confirmLabel: 'Hủy cơ hội',
        danger: true,
      },
      run: run('cancel'),
    });
  }
  return actions;
}

/** `/association/trade/opportunities/:opportunityId`. */
export function OpportunityAdminDetailPage() {
  const { opportunityId = '' } = useParams();
  const { tenantId } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => b2bAssociationApi.managedOpportunity(tenantId, opportunityId, signal),
    [tenantId, opportunityId],
  );
  const opportunity = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <ResourceView resource={opportunity} describe={describeB2B}>
        {(data) => (
          <>
            <PageHeader
              title={data.title}
              meta={<StatusBadge {...opportunityStatus(data.status)} />}
              breadcrumbs={crumbs(data.title, [
                { label: 'Cơ hội', to: tradeAdminPaths.opportunities },
              ])}
              actions={
                data.status === 'DRAFT' || data.status === 'OPEN' ? (
                  <Link
                    className={buttonClassName('outline')}
                    to={tradeAdminPaths.editOpportunity(data.tradeOpportunityId)}
                  >
                    Chỉnh sửa
                  </Link>
                ) : undefined
              }
            />
            <OpportunitySummary opportunity={data} />
            <Panel title="Trạng thái">
              <LifecycleActions
                actions={opportunityActions(tenantId, data)}
                describe={describeB2B}
                onDone={(_, result) => opportunity.setData(() => result as TradeOpportunityView)}
              />
              {data.status === 'CLOSED' ||
              data.status === 'CANCELLED' ||
              data.status === 'EXPIRED' ? (
                <p className="text-body text-fg-secondary">Cơ hội đã kết thúc.</p>
              ) : null}
            </Panel>
            {data.status === 'DRAFT' || data.status === 'OPEN' ? (
              <Panel
                title="Mời doanh nghiệp"
                description="Tìm doanh nghiệp hội viên của hiệp hội để mời tham gia cơ hội."
              >
                <InvitePanel opportunity={data} />
              </Panel>
            ) : null}
          </>
        )}
      </ResourceView>
    </div>
  );
}

function InvitePanel({ opportunity }: { opportunity: TradeOpportunityView }) {
  const { tenantId } = useCommunityAuthority();
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const invite = useSubmitAction((signal, company: CompanyLookupItem) =>
    b2bAssociationApi.invite(tenantId, opportunity.tradeOpportunityId, company.companyId, signal),
  );
  async function select(company: CompanyLookupItem) {
    setError(null);
    const outcome = await invite.run(company);
    if (outcome.status === 'success') setVersion((v) => v + 1);
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  return (
    <div className="flex flex-col gap-4">
      <CompanySearch
        tenantId={tenantId}
        disabled={invite.pending}
        onSelect={(company) => void select(company)}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <SentInvitations opportunityId={opportunity.tradeOpportunityId} key={version} />
    </div>
  );
}

function SentInvitations({ opportunityId }: { opportunityId?: string }) {
  const { tenantId } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bAssociationApi.sentInvitations(tenantId, { opportunityId, page, pageSize: 20 }, signal),
    [tenantId, opportunityId, page],
  );
  const records = useAsyncResource(loader);
  return (
    <Panel
      title="Lời mời đã gửi"
      actions={
        <Button variant="outline" onClick={records.reload}>
          Làm mới
        </Button>
      }
    >
      <ResourceView resource={records} describe={describeB2B}>
        {(data) => (
          <PagedList
            page={data}
            loading={records.status === 'loading'}
            onPage={setPage}
            empty={{ title: 'Chưa có lời mời đã gửi' }}
          >
            {(items) => (
              <ul className="flex flex-col gap-3">
                {items.map((invitation) => (
                  <li
                    key={invitation.opportunityInvitationId}
                    className="rounded-md border border-border p-3"
                  >
                    <span className="text-body">Doanh nghiệp: {invitation.companyId}</span> ·{' '}
                    <StatusBadge {...invitationStatus(invitation.status)} />
                    <p className="text-caption text-fg-muted">
                      Cơ hội: {invitation.tradeOpportunityId} ·{' '}
                      <When value={invitation.invitedAt} />
                    </p>
                    {invitation.status === 'PENDING' ? (
                      <LifecycleActions
                        describe={describeB2B}
                        actions={[
                          {
                            key: 'cancel',
                            label: 'Hủy lời mời',
                            confirm: {
                              title: 'Hủy lời mời?',
                              description: invitation.companyId,
                              confirmLabel: 'Hủy lời mời',
                            },
                            run: (signal) =>
                              b2bAssociationApi.cancelInvitation(
                                tenantId,
                                invitation.tradeOpportunityId,
                                invitation.opportunityInvitationId,
                                signal,
                              ),
                          },
                        ]}
                        onDone={records.reload}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

function SentIntroductions() {
  const { tenantId } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bAssociationApi.sentIntroductions(tenantId, { page, pageSize: 20 }, signal),
    [tenantId, page],
  );
  const records = useAsyncResource(loader);
  return (
    <Panel
      title="Giới thiệu đã gửi"
      actions={
        <Button variant="outline" onClick={records.reload}>
          Làm mới
        </Button>
      }
    >
      <ResourceView resource={records} describe={describeB2B}>
        {(data) => (
          <PagedList
            page={data}
            loading={records.status === 'loading'}
            onPage={setPage}
            empty={{ title: 'Chưa có giới thiệu đã gửi' }}
          >
            {(items) => (
              <ul className="flex flex-col gap-3">
                {items.map((item) => (
                  <li key={item.introductionId} className="rounded-md border border-border p-3">
                    <p className="text-body">
                      {item.fromCompanyId} → {item.toCompanyId}
                    </p>
                    <p className="text-caption">
                      {item.status} · <When value={item.createdAt} />
                    </p>
                    {item.message ? <p className="text-body">{item.message}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

interface OpportunityDraft {
  title: string;
  description: string;
  sourceType: OpportunitySourceType;
  visibility: OpportunityVisibility;
  externalPartyName: string;
  validUntil: string;
  requirements: RequirementInput[];
}

const toDraft = (item: TradeOpportunityView | null): OpportunityDraft => ({
  title: item?.title ?? '',
  description: item?.description ?? '',
  sourceType: item?.sourceType ?? 'EXTERNAL_BUYER',
  visibility: item?.visibility ?? 'MEMBERS_ONLY',
  externalPartyName: item?.externalPartyName ?? '',
  validUntil: toLocalInput(item?.validUntil),
  requirements:
    item?.requirements.map(({ requirementType, requirementText, isMandatory }) => ({
      requirementType,
      requirementText,
      isMandatory,
    })) ?? [],
});

/** `/association/trade/opportunities/new` and `/:opportunityId/edit`. */
export function OpportunityEditorPage() {
  const { opportunityId } = useParams();
  const { tenantId } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal): Promise<TradeOpportunityView | null> =>
      opportunityId
        ? b2bAssociationApi.managedOpportunity(tenantId, opportunityId, signal)
        : Promise.resolve(null),
    [tenantId, opportunityId],
  );
  const opportunity = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={opportunityId ? 'Chỉnh sửa cơ hội' : 'Tạo cơ hội giao thương'}
        description="Cơ hội mới được lưu ở dạng bản nháp; mở cơ hội để hội viên nhìn thấy."
        breadcrumbs={crumbs(opportunityId ? 'Chỉnh sửa' : 'Tạo mới', [
          { label: 'Cơ hội', to: tradeAdminPaths.opportunities },
        ])}
      />
      <ResourceView resource={opportunity} describe={describeB2B}>
        {(data) => <OpportunityForm key={data?.updatedAt ?? 'new'} opportunity={data} />}
      </ResourceView>
    </div>
  );
}

function OpportunityForm({ opportunity }: { opportunity: TradeOpportunityView | null }) {
  const { tenantId } = useCommunityAuthority();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<OpportunityDraft>(() => toDraft(opportunity));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const save = useSubmitAction((signal, input: TradeOpportunityInput) =>
    opportunity
      ? b2bAssociationApi.updateOpportunity(tenantId, opportunity.tradeOpportunityId, input, signal)
      : b2bAssociationApi.createOpportunity(tenantId, input, signal),
  );

  function validate(): TradeOpportunityInput | null {
    const next: Record<string, string> = {};
    if (!draft.title.trim()) next.title = 'Nhập tiêu đề.';
    if (!draft.description.trim()) next.description = 'Nhập mô tả.';
    const validUntil = fromLocalInput(draft.validUntil);
    if (validUntil && Date.parse(validUntil) <= Date.now())
      next.validUntil = 'Hạn phải ở tương lai.';
    if (draft.requirements.some((item) => !item.requirementText.trim()))
      next.requirements = 'Nhập nội dung cho mọi tiêu chí hoặc xóa tiêu chí trống.';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    return {
      title: draft.title.trim(),
      description: draft.description.trim(),
      sourceType: draft.sourceType,
      visibility: draft.visibility,
      externalPartyName: draft.externalPartyName.trim() || null,
      validUntil,
      requirements: draft.requirements.map((item) => ({
        ...item,
        requirementText: item.requirementText.trim(),
      })),
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const input = validate();
    if (!input) return;
    const outcome = await save.run(input);
    if (outcome.status === 'success')
      void navigate(tradeAdminPaths.opportunity(outcome.value.tradeOpportunityId), {
        replace: true,
      });
    else if (outcome.status === 'error') setFailure(b2bErrorMessage(outcome.error));
  }

  const setRequirement = (index: number, patch: Partial<RequirementInput>) =>
    setDraft((current) => ({
      ...current,
      requirements: current.requirements.map((item, position) =>
        position === index ? { ...item, ...patch } : item,
      ),
    }));

  return (
    <Panel>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Tiêu đề"
          required
          maxLength={250}
          value={draft.title}
          error={errors.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
        <TextAreaField
          label="Mô tả"
          required
          rows={6}
          maxLength={20000}
          value={draft.description}
          error={errors.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Nguồn cơ hội"
            value={draft.sourceType}
            options={OPPORTUNITY_SOURCE_TYPES.map((value) => ({
              value,
              label: SOURCE_TYPE_LABELS[value],
            }))}
            onChange={(event) =>
              setDraft({ ...draft, sourceType: event.target.value as OpportunitySourceType })
            }
          />
          <TextField
            label="Tên đối tác bên ngoài (không bắt buộc)"
            maxLength={255}
            value={draft.externalPartyName}
            onChange={(event) => setDraft({ ...draft, externalPartyName: event.target.value })}
          />
          <SelectField
            label="Đối tượng"
            value={draft.visibility}
            options={OPPORTUNITY_VISIBILITIES.map((value) => ({
              value,
              label: OPPORTUNITY_VISIBILITY_LABELS[value],
            }))}
            onChange={(event) =>
              setDraft({ ...draft, visibility: event.target.value as OpportunityVisibility })
            }
          />
          <TextField
            label="Hạn (không bắt buộc)"
            type="datetime-local"
            value={draft.validUntil}
            error={errors.validUntil}
            onChange={(event) => setDraft({ ...draft, validUntil: event.target.value })}
          />
        </div>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-body font-semibold text-fg">Tiêu chí doanh nghiệp</legend>
          {draft.requirements.map((item, index) => (
            <div key={index} className="flex flex-col gap-2 rounded-md border border-border p-3">
              <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
                <SelectField
                  label="Loại tiêu chí"
                  value={item.requirementType}
                  options={REQUIREMENT_TYPES.map((value) => ({
                    value,
                    label: REQUIREMENT_TYPE_LABELS[value],
                  }))}
                  onChange={(event) =>
                    setRequirement(index, {
                      requirementType: event.target.value as RequirementInput['requirementType'],
                    })
                  }
                />
                <TextField
                  label="Nội dung"
                  value={item.requirementText}
                  onChange={(event) =>
                    setRequirement(index, { requirementText: event.target.value })
                  }
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CheckboxField
                  label="Bắt buộc"
                  checked={item.isMandatory}
                  onChange={(checked) => setRequirement(index, { isMandatory: checked })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      requirements: current.requirements.filter(
                        (_, position) => position !== index,
                      ),
                    }))
                  }
                >
                  Xóa tiêu chí
                </Button>
              </div>
            </div>
          ))}
          {errors.requirements ? (
            <p className="text-caption text-danger">{errors.requirements}</p>
          ) : null}
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={draft.requirements.length >= 100}
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  requirements: [
                    ...current.requirements,
                    { requirementType: 'INDUSTRY', requirementText: '', isMandatory: false },
                  ],
                }))
              }
            >
              Thêm tiêu chí
            </Button>
          </div>
        </fieldset>
        {failure ? <Alert tone="danger">{failure}</Alert> : null}
        <div className="flex gap-3">
          <Button type="submit" loading={save.pending}>
            {opportunity ? 'Lưu thay đổi' : 'Lưu bản nháp'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void navigate(-1)}>
            Hủy
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/** `/association/trade/introductions`: the association introduces two member companies. */
export function AssociationIntroductionPage() {
  const { tenantId } = useCommunityAuthority();
  const [from, setFrom] = useState<CompanyLookupItem | null>(null);
  const [to, setTo] = useState<CompanyLookupItem | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [sentVersion, setSentVersion] = useState(0);
  const send = useSubmitAction((signal, fromId: string, toId: string) =>
    b2bAssociationApi.introduce(
      tenantId,
      { fromCompanyId: fromId, toCompanyId: toId, message: message.trim() || null },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setDone(null);
    if (!from || !to) return setError('Chọn đủ hai doanh nghiệp.');
    if (from.companyId.toLowerCase() === to.companyId.toLowerCase())
      return setError('Hai doanh nghiệp phải khác nhau.');
    const outcome = await send.run(from.companyId, to.companyId);
    if (outcome.status === 'success') {
      setDone(`Đã giới thiệu ${from.displayName} tới ${to.displayName}.`);
      setSentVersion((v) => v + 1);
      setFrom(null);
      setTo(null);
      setMessage('');
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
    }
  }
  const picker = (
    label: string,
    value: CompanyLookupItem | null,
    onChange: (company: CompanyLookupItem | null) => void,
  ) =>
    value ? (
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-body">
          {label}: <strong>{value.displayName}</strong>
        </span>
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Đổi
        </Button>
      </div>
    ) : (
      <div className="flex flex-col gap-1">
        <p className="text-body font-semibold text-fg">{label}</p>
        <CompanySearch tenantId={tenantId} onSelect={onChange} />
      </div>
    );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Giới thiệu doanh nghiệp"
        description="Hiệp hội giới thiệu hai doanh nghiệp hội viên đang hoạt động. Doanh nghiệp được giới thiệu tới sẽ nhận lời hoặc từ chối."
        breadcrumbs={crumbs('Giới thiệu')}
      />
      <Panel>
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          {picker('Doanh nghiệp được giới thiệu', from, setFrom)}
          {picker('Giới thiệu tới', to, setTo)}
          <TextAreaField
            label="Lời nhắn (không bắt buộc)"
            rows={3}
            maxLength={4000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {done ? <Alert tone="success">{done}</Alert> : null}
          <div>
            <Button type="submit" loading={send.pending}>
              Gửi lời giới thiệu
            </Button>
          </div>
        </form>
      </Panel>
      <SentIntroductions key={sentVersion} />
    </div>
  );
}
