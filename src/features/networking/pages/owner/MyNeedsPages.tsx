import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '@/features/community/components/CommunityUi';
import { fromLocalInput, toLocalInput } from '@/features/community/model/dateTime';
import { useBusinessCommunity } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  CheckboxField,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { RecommendationsPanel } from '../../components/RecommendationsPanel';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import {
  NEED_STATUSES,
  NEED_TYPES,
  NEED_VISIBILITIES,
  type BusinessNeedInput,
  type BusinessNeedView,
  type NeedType,
  type NeedVisibility,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  isVersionConflict,
  NEED_TYPE_LABELS,
  NEED_VISIBILITY_LABELS,
  needStatus,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

const SCOPED: readonly NeedVisibility[] = ['ASSOCIATION_SCOPED', 'CROSS_ASSOCIATION_OPT_IN'];

/** `/business/networking/my-needs`: the Company's own needs in every status. */
export function MyNeedsPage() {
  const { companyId } = useOwnerScope();
  const [query, setQuery] = useState({ status: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.myNeeds(
        companyId,
        { page: query.page, pageSize: 20, status: query.status },
        signal,
      ),
    [companyId, query],
  );
  const needs = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Bài đăng của doanh nghiệp"
        description="Đăng bài mua, tìm đối tác, nhà cung cấp… và chọn phạm vi hiển thị."
        breadcrumbs={[
          { label: 'Giao thương', to: networkingPaths.home },
          { label: 'Bài đăng của tôi' },
        ]}
        actions={
          <Link className={buttonClassName('primary')} to={networkingPaths.newNeed}>
            Đăng bài
          </Link>
        }
      />
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Trạng thái"
            value={query.status}
            placeholder="Tất cả trạng thái"
            options={NEED_STATUSES.map((value) => ({ value, label: needStatus(value).label }))}
            onChange={(event) => setQuery({ status: event.target.value, page: 1 })}
          />
        </div>
        <ResourceView resource={needs} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={needs.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'network', title: 'Chưa có bài đăng nào' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((need) => (
                    <li
                      key={need.businessNeedId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{need.title}</p>
                        <p className="text-caption text-fg-secondary">
                          {NEED_TYPE_LABELS[need.needType] ?? need.needType} ·{' '}
                          {NEED_VISIBILITY_LABELS[need.visibility] ?? need.visibility} · Cập nhật{' '}
                          <When value={need.updatedAt} />
                        </p>
                      </div>
                      <StatusBadge {...needStatus(need.status)} />
                      <Link
                        className={buttonClassName('outline')}
                        to={networkingPaths.myNeed(need.businessNeedId)}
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
    </div>
  );
}

function needActions(companyId: string, need: BusinessNeedView): LifecycleAction[] {
  const run = (command: 'activate' | 'pause' | 'close') => (signal: AbortSignal) =>
    b2bOwnerApi.transitionNeed(companyId, need.businessNeedId, command, need.version, signal);
  const actions: LifecycleAction[] = [];
  if (need.status === 'DRAFT' || need.status === 'PAUSED') {
    actions.push({
      key: 'activate',
      label: need.status === 'DRAFT' ? 'Công bố' : 'Hiển thị lại',
      variant: 'primary',
      run: run('activate'),
    });
  }
  if (need.status === 'ACTIVE') {
    actions.push({ key: 'pause', label: 'Tạm dừng', run: run('pause') });
  }
  if (need.status === 'DRAFT' || need.status === 'ACTIVE' || need.status === 'PAUSED') {
    actions.push({
      key: 'close',
      label: 'Đóng bài đăng',
      variant: 'danger',
      confirm: {
        title: 'Đóng bài đăng?',
        description: 'Bài đăng đã đóng không thể mở lại hoặc chỉnh sửa.',
        confirmLabel: 'Đóng',
        danger: true,
      },
      run: run('close'),
    });
  }
  return actions;
}

/** `/business/networking/my-needs/:needId`. */
export function MyNeedDetailPage() {
  const { needId = '' } = useParams();
  const { companyId } = useOwnerScope();
  const { associations } = useBusinessCommunity();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.myNeed(companyId, needId, signal),
    [companyId, needId],
  );
  const need = useAsyncResource(loader);
  const editable = (status: string) =>
    status === 'DRAFT' || status === 'ACTIVE' || status === 'PAUSED';
  const scopeName = (tenantId: string) =>
    associations.find((item) => item.tenantId.toLowerCase() === tenantId.toLowerCase())?.name ??
    'Hiệp hội khác';
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => (
          <>
            <PageHeader
              title={data.title}
              meta={<StatusBadge {...needStatus(data.status)} />}
              breadcrumbs={[
                { label: 'Giao thương', to: networkingPaths.home },
                { label: 'Bài đăng của tôi', to: networkingPaths.myNeeds },
                { label: data.title },
              ]}
              actions={
                editable(data.status) ? (
                  <Link
                    className={buttonClassName('outline')}
                    to={networkingPaths.editNeed(data.businessNeedId)}
                  >
                    Chỉnh sửa
                  </Link>
                ) : undefined
              }
            />
            <Panel>
              <DetailList
                items={[
                  {
                    label: 'Loại bài đăng',
                    value: NEED_TYPE_LABELS[data.needType] ?? data.needType,
                  },
                  {
                    label: 'Phạm vi hiển thị',
                    value: NEED_VISIBILITY_LABELS[data.visibility] ?? data.visibility,
                  },
                  {
                    label: 'Hiệp hội áp dụng',
                    wide: true,
                    value: data.associationScopeTenantIds.map(scopeName).join(', '),
                  },
                  { label: 'Hiệu lực từ', value: <When value={data.validFrom} /> },
                  { label: 'Hiệu lực đến', value: <When value={data.validUntil} /> },
                  { label: 'Tạo lúc', value: <When value={data.createdAt} /> },
                  { label: 'Cập nhật', value: <When value={data.updatedAt} /> },
                  {
                    label: 'Mô tả',
                    wide: true,
                    value: <p className="whitespace-pre-line">{data.description}</p>,
                  },
                ]}
              />
            </Panel>
            <Panel title="Trạng thái">
              <LifecycleActions
                actions={needActions(companyId, data)}
                describe={(error) => {
                  if (isVersionConflict(error)) need.reload();
                  return b2bErrorMessage(error);
                }}
                onDone={(_, result) => need.setData(() => result as BusinessNeedView)}
              />
              {data.status === 'CLOSED' || data.status === 'EXPIRED' ? (
                <p className="text-body text-fg-secondary">Bài đăng đã kết thúc.</p>
              ) : null}
            </Panel>
            <NeedRecommendations companyId={companyId} need={data} scopeName={scopeName} />
          </>
        )}
      </ResourceView>
    </div>
  );
}

/** AI partner suggestions for one of the need's association scopes. */
function NeedRecommendations({
  companyId,
  need,
  scopeName,
}: {
  companyId: string;
  need: BusinessNeedView;
  scopeName: (tenantId: string) => string;
}) {
  const scopes = need.associationScopeTenantIds;
  const [tenantId, setTenantId] = useState(scopes[0] ?? '');
  const needId = need.businessNeedId;
  const load = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.needRecommendations(companyId, needId, tenantId, signal),
    [companyId, needId, tenantId],
  );
  const refresh = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.recommendForNeed(companyId, needId, tenantId, signal),
    [companyId, needId, tenantId],
  );
  const dismiss = useCallback(
    (partnerId: string) => b2bOwnerApi.dismissRecommendation(companyId, needId, partnerId),
    [companyId, needId],
  );
  const restore = useCallback(
    (partnerId: string) => b2bOwnerApi.restoreRecommendation(companyId, needId, partnerId),
    [companyId, needId],
  );
  const seen = useCallback(
    (companyIds: string[]) =>
      b2bOwnerApi.markRecommendationsSeen(companyId, needId, tenantId, companyIds),
    [companyId, needId, tenantId],
  );
  const unavailableReason =
    need.visibility === 'PRIVATE'
      ? 'Bài đăng riêng tư không dùng được gợi ý đối tác. Đổi phạm vi hiển thị để nhận gợi ý.'
      : need.status !== 'ACTIVE'
        ? 'Công bố bài đăng để nhận gợi ý đối tác.'
        : !tenantId
          ? 'Chọn hiệp hội áp dụng cho bài đăng để nhận gợi ý đối tác.'
          : null;
  return (
    <RecommendationsPanel
      key={tenantId}
      realtimeCompanyId={companyId}
      explanation={{
        tenantId,
        path: (id) =>
          `/api/companies/${encodeURIComponent(companyId)}/b2b/needs/${encodeURIComponent(needId)}/recommendations/${encodeURIComponent(id)}/explanation`,
      }}
      title="Gợi ý đối tác bằng AI"
      description="Doanh nghiệp hội viên có hồ sơ phù hợp với bài đăng này, tự cập nhật khi bài đăng hoặc hội viên thay đổi."
      unavailableReason={unavailableReason}
      load={load}
      refresh={refresh}
      onDismiss={dismiss}
      onRestore={restore}
      onSeen={seen}
      companyHref={networkingPaths.company}
    >
      {scopes.length > 1 ? (
        <div className="max-w-sm">
          <SelectField
            label="Tìm trong hiệp hội"
            value={tenantId}
            options={scopes.map((value) => ({ value, label: scopeName(value) }))}
            onChange={(event) => setTenantId(event.target.value)}
          />
        </div>
      ) : null}
    </RecommendationsPanel>
  );
}

interface NeedDraft {
  title: string;
  description: string;
  needType: NeedType;
  visibility: NeedVisibility;
  validFrom: string;
  validUntil: string;
  scopes: string[];
}

const toDraft = (need: BusinessNeedView | null, defaultTenant: string): NeedDraft => ({
  title: need?.title ?? '',
  description: need?.description ?? '',
  needType: need?.needType ?? 'BUY',
  visibility: need?.visibility ?? 'ASSOCIATION_SCOPED',
  validFrom: toLocalInput(need?.validFrom),
  validUntil: toLocalInput(need?.validUntil),
  scopes: need?.associationScopeTenantIds ?? [defaultTenant],
});

/** `/business/networking/my-needs/new` and `/:needId/edit`. */
export function NeedEditorPage() {
  const { needId } = useParams();
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal): Promise<BusinessNeedView | null> =>
      needId ? b2bOwnerApi.myNeed(companyId, needId, signal) : Promise.resolve(null),
    [companyId, needId],
  );
  const need = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={needId ? 'Chỉnh sửa bài đăng' : 'Đăng bài mới'}
        description="Bài đăng mới được lưu ở dạng bản nháp; công bố để doanh nghiệp khác nhìn thấy."
        breadcrumbs={[
          { label: 'Giao thương', to: networkingPaths.home },
          { label: 'Bài đăng của tôi', to: networkingPaths.myNeeds },
          { label: needId ? 'Chỉnh sửa' : 'Đăng mới' },
        ]}
      />
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => <NeedForm key={data?.version ?? 'new'} need={data} onReload={need.reload} />}
      </ResourceView>
    </div>
  );
}

function NeedForm({ need, onReload }: { need: BusinessNeedView | null; onReload: () => void }) {
  const { companyId, tenantId } = useOwnerScope();
  const { associations } = useBusinessCommunity();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<NeedDraft>(() => toDraft(need, tenantId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const eligible = associations.filter((item) => item.membershipStatus === 'ACTIVE');
  const save = useSubmitAction((signal, input: BusinessNeedInput) =>
    need
      ? b2bOwnerApi.updateNeed(
          companyId,
          need.businessNeedId,
          { ...input, expectedVersion: need.version },
          signal,
        )
      : b2bOwnerApi.createNeed(companyId, input, signal),
  );

  function validate(): BusinessNeedInput | null {
    const next: Record<string, string> = {};
    if (!draft.title.trim()) next.title = 'Nhập tiêu đề.';
    else if (draft.title.trim().length > 250) next.title = 'Tiêu đề tối đa 250 ký tự.';
    if (!draft.description.trim()) next.description = 'Nhập mô tả bài đăng.';
    const validFrom = fromLocalInput(draft.validFrom);
    const validUntil = fromLocalInput(draft.validUntil);
    if (validFrom && validUntil && Date.parse(validFrom) >= Date.parse(validUntil))
      next.validUntil = 'Ngày kết thúc phải sau ngày bắt đầu.';
    const scoped = SCOPED.includes(draft.visibility);
    if (scoped && draft.scopes.length === 0) next.scopes = 'Chọn ít nhất một hiệp hội.';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    return {
      title: draft.title.trim(),
      description: draft.description.trim(),
      needType: draft.needType,
      visibility: draft.visibility,
      validFrom,
      validUntil,
      associationScopeTenantIds: scoped ? draft.scopes : [],
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const input = validate();
    if (!input) return;
    const outcome = await save.run(input);
    if (outcome.status === 'success') {
      void navigate(networkingPaths.myNeed(outcome.value.businessNeedId), { replace: true });
    } else if (outcome.status === 'error') {
      setFailure(b2bErrorMessage(outcome.error));
      if (isVersionConflict(outcome.error)) onReload();
    }
  }

  const toggleScope = (tenant: string, checked: boolean) =>
    setDraft((current) => ({
      ...current,
      scopes: checked
        ? [...current.scopes, tenant]
        : current.scopes.filter((item) => item.toLowerCase() !== tenant.toLowerCase()),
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
          value={draft.description}
          error={errors.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Loại bài đăng"
            value={draft.needType}
            options={NEED_TYPES.map((value) => ({ value, label: NEED_TYPE_LABELS[value] }))}
            onChange={(event) => setDraft({ ...draft, needType: event.target.value as NeedType })}
          />
          <SelectField
            label="Phạm vi hiển thị"
            value={draft.visibility}
            options={NEED_VISIBILITIES.map((value) => ({
              value,
              label: NEED_VISIBILITY_LABELS[value],
            }))}
            onChange={(event) =>
              setDraft({ ...draft, visibility: event.target.value as NeedVisibility })
            }
          />
          <TextField
            label="Hiệu lực từ (không bắt buộc)"
            type="datetime-local"
            value={draft.validFrom}
            onChange={(event) => setDraft({ ...draft, validFrom: event.target.value })}
          />
          <TextField
            label="Hiệu lực đến (không bắt buộc)"
            type="datetime-local"
            value={draft.validUntil}
            error={errors.validUntil}
            onChange={(event) => setDraft({ ...draft, validUntil: event.target.value })}
          />
        </div>
        {SCOPED.includes(draft.visibility) ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-body font-semibold text-fg">Hiệp hội áp dụng</legend>
            {eligible.length === 0 ? (
              <Alert tone="warning">
                Doanh nghiệp chưa có tư cách hội viên đang hoạt động ở hiệp hội nào.
              </Alert>
            ) : (
              eligible.map((item) => (
                <CheckboxField
                  key={item.tenantId}
                  label={item.name}
                  checked={draft.scopes.some(
                    (scope) => scope.toLowerCase() === item.tenantId.toLowerCase(),
                  )}
                  onChange={(checked) => toggleScope(item.tenantId, checked)}
                />
              ))
            )}
            {errors.scopes ? <p className="text-caption text-danger">{errors.scopes}</p> : null}
          </fieldset>
        ) : (
          <p className="text-caption text-fg-secondary">
            {draft.visibility === 'PRIVATE'
              ? 'Bài đăng riêng tư không xuất hiện trong tìm kiếm của doanh nghiệp khác.'
              : 'Bài đăng công khai hiển thị với doanh nghiệp hội viên trong các hiệp hội mà bạn tham gia.'}
          </p>
        )}
        {failure ? <Alert tone="danger">{failure}</Alert> : null}
        <div className="flex gap-3">
          <Button type="submit" loading={save.pending}>
            {need ? 'Lưu thay đổi' : 'Lưu bản nháp'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void navigate(-1)}>
            Hủy
          </Button>
        </div>
      </form>
    </Panel>
  );
}
