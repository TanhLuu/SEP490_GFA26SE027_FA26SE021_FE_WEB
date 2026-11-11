import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PagedList, ResourceView, When, useBusinessCommunity } from '@/features/community';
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
import { b2bOwnerApi } from '../../api/b2bApi';
import { PostNavigation } from '../../components/PostNavigation';
import { PostExpiryFields } from '../../components/PostExpiryFields';
import { fromLocalInput, toLocalInput } from '@/shared/utils/dateTimeInput';
import { TradeFields } from '../../components/TradeFields';
import { ProductCategoryPicker } from '../../components/ProductCategoryPicker';
import { tradeDraft, parseTrade, type TradeDraft } from '../../model/tradeDetails';
import { OwnPostDetails } from '../../components/OwnPostDetails';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import {
  NEED_STATUSES,
  NEED_TYPES,
  type BusinessNeedInput,
  type BusinessNeedView,
  type NeedType,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  isVersionConflict,
  NEED_TYPE_LABELS,
  needStatus,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';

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
    <div className="biz-trade-page biz-trade-posts flex flex-col gap-6">
      <BusinessWorkspaceHero icon="document" label="Bài đăng của doanh nghiệp">
        <PageHeader
          title="Bài đăng của doanh nghiệp"
          description="Tất cả bài muốn mua, muốn bán của doanh nghiệp. Mỗi bài chỉ hiển thị trong các hiệp hội áp dụng."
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
      </BusinessWorkspaceHero>
      <PostNavigation />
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
                          {NEED_TYPE_LABELS[need.needType] ?? need.needType} · Trong hiệp hội · Cập
                          nhật <When value={need.updatedAt} />
                        </p>
                        {need.expiresAt ? (
                          <p className="text-caption text-fg-secondary">
                            Kết thúc hiển thị: <When value={need.expiresAt} />
                          </p>
                        ) : null}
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

/** The owner endpoint also supports drafts, paused and expired posts. */
export function MyNeedDetailPage() {
  const { needId = '' } = useParams();
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.myNeed(companyId, needId, signal),
    [companyId, needId],
  );
  const need = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => (
          <OwnPostDetails
            need={data}
            onReload={need.reload}
            onChanged={(value) => need.setData(() => value)}
          />
        )}
      </ResourceView>
    </div>
  );
}

interface NeedDraft {
  productCategoryId: string;
  trade: TradeDraft;
  customExpiry: boolean;
  expiresAt: string;
  title: string;
  description: string;
  needType: NeedType;
  scopes: string[];
}

const toDraft = (need: BusinessNeedView | null, defaultTenant: string): NeedDraft => ({
  productCategoryId: need?.productCategory?.id ?? '',
  trade: tradeDraft(need),
  customExpiry: !!need?.expiresAt,
  expiresAt: toLocalInput(need?.expiresAt),
  title: need?.title ?? '',
  description: need?.description ?? '',
  needType: need?.needType ?? 'BUY',
  scopes: need?.associationScopeTenantIds ?? [defaultTenant],
});

/** `/business/networking/my-needs/new` and `/:needId/edit`. */
export function NeedEditorPage() {
  const { needId } = useParams();
  const [search] = useSearchParams();
  const copyFrom = search.get('copyFrom');
  const sourceId = needId ?? copyFrom;
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal): Promise<BusinessNeedView | null> =>
      sourceId ? b2bOwnerApi.myNeed(companyId, sourceId, signal) : Promise.resolve(null),
    [companyId, sourceId],
  );
  const need = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={needId ? 'Chỉnh sửa bài đăng' : copyFrom ? 'Đăng lại bài' : 'Đăng bài mới'}
        description="Viết nhu cầu mua hoặc bán, chọn nơi đăng và lưu bản nháp trước khi công bố."
        breadcrumbs={[
          { label: 'Giao thương', to: networkingPaths.home },
          { label: 'Bài đăng của tôi', to: networkingPaths.myNeeds },
          { label: needId ? 'Chỉnh sửa' : 'Đăng mới' },
        ]}
      />
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => (
          <NeedForm
            key={data?.version ?? 'new'}
            need={needId ? data : null}
            copy={needId ? null : data}
            onReload={need.reload}
          />
        )}
      </ResourceView>
    </div>
  );
}

function NeedForm({
  need,
  copy,
  onReload,
}: {
  need: BusinessNeedView | null;
  copy: BusinessNeedView | null;
  onReload: () => void;
}) {
  const { companyId, tenantId } = useOwnerScope();
  const { associations } = useBusinessCommunity();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<NeedDraft>(() =>
    toDraft(
      need ?? (copy ? { ...copy, expiresAt: null, associationScopeTenantIds: [tenantId] } : null),
      tenantId,
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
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
    if (!draft.productCategoryId) next.productCategoryId = 'Chọn danh mục sản phẩm.';
    if (!draft.title.trim()) next.title = 'Nhập tiêu đề.';
    else if (draft.title.trim().length > 250) next.title = 'Tiêu đề tối đa 250 ký tự.';
    if (!draft.description.trim()) next.description = 'Nhập mô tả bài đăng.';
    else if (draft.description.trim().length > 4000) next.description = 'Mô tả tối đa 4000 ký tự.';
    const trade = parseTrade(draft.trade, draft.needType === 'BUY');
    if (need?.trade) {
      const original = tradeDraft(need);
      for (const field of ['requiredFrom', 'requiredUntil'] as const)
        if (draft.trade[field] === original[field]) trade.value[field] = need.trade[field] ?? null;
    }
    for (const [key, value] of Object.entries(trade.errors)) next['trade.' + key] = value;
    const expiresAt = draft.customExpiry
      ? need?.expiresAt && draft.expiresAt === toLocalInput(need.expiresAt)
        ? need.expiresAt
        : fromLocalInput(draft.expiresAt)
      : null;
    if (draft.customExpiry && (!expiresAt || Date.parse(expiresAt) <= Date.now()))
      next.expiresAt = 'Chọn ngày và giờ kết thúc trong tương lai.';
    if (draft.scopes.length === 0) next.scopes = 'Chọn ít nhất một hiệp hội.';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    return {
      productCategoryId: draft.productCategoryId,
      trade: trade.value,
      expiresAt,
      title: draft.title.trim(),
      description: draft.description.trim(),
      needType: draft.needType,
      associationScopeTenantIds: draft.scopes,
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    setConflict(false);
    const input = validate();
    if (!input) return;
    const outcome = await save.run(input);
    if (outcome.status === 'success') {
      void navigate(networkingPaths.myNeed(outcome.value.businessNeedId), { replace: true });
    } else if (outcome.status === 'error') {
      setFailure(b2bErrorMessage(outcome.error));
      setConflict(isVersionConflict(outcome.error));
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
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
        <fieldset disabled={save.pending} className="contents">
          {need && !need.productCategory ? (
            <Alert tone="warning">Chọn danh mục để kích hoạt tin</Alert>
          ) : null}
          <ProductCategoryPicker
            value={draft.productCategoryId}
            onChange={(id) => setDraft({ ...draft, productCategoryId: id })}
            disabled={save.pending}
            error={errors.productCategoryId}
          />
          <fieldset className="space-y-3">
            <legend className="text-body font-semibold text-fg">Bạn muốn làm gì?</legend>
            <div className="grid grid-cols-2 gap-3">
              {NEED_TYPES.map((value) => (
                <label
                  key={value}
                  className={`relative cursor-pointer rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-focus ${draft.needType === value ? 'border-primary bg-primary/5' : 'border-border bg-surface hover:bg-subtle'}`}
                >
                  <input
                    type="radio"
                    name="needType"
                    className="sr-only"
                    aria-label={NEED_TYPE_LABELS[value]}
                    checked={draft.needType === value}
                    onChange={() => setDraft({ ...draft, needType: value })}
                  />
                  <span className="flex items-center justify-between gap-2 text-body font-semibold text-fg">
                    {NEED_TYPE_LABELS[value]}
                    <span aria-hidden="true">{draft.needType === value ? '●' : '○'}</span>
                  </span>
                  <span className="mt-1 block text-caption text-fg-secondary">
                    {value === 'BUY'
                      ? 'Tìm sản phẩm hoặc dịch vụ'
                      : 'Cung cấp sản phẩm hoặc dịch vụ'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <TextField
            label="Tiêu đề"
            required
            maxLength={250}
            value={draft.title}
            error={errors.title}
            placeholder={
              draft.needType === 'BUY'
                ? 'Ví dụ: Cần mua hộp giấy đựng thực phẩm'
                : 'Ví dụ: Cung cấp hộp giấy theo yêu cầu'
            }
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
          <TextAreaField
            label="Mô tả"
            maxLength={4000}
            required
            rows={4}
            value={draft.description}
            error={errors.description}
            placeholder="Mô tả nhu cầu, quy cách, kỹ thuật hoặc chứng nhận cần có để đối tác hiểu rõ."
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
          <fieldset
            className={
              eligible.length === 1 ? 'space-y-1' : 'space-y-2 rounded-xl border border-border p-4'
            }
          >
            <legend
              className={eligible.length === 1 ? 'sr-only' : 'px-1 text-body font-semibold text-fg'}
            >
              Nơi đăng bài
            </legend>
            {eligible.length === 0 ? (
              <Alert tone="warning">
                Bạn cần có tư cách hội viên đang hoạt động để đăng bài trong hiệp hội.
              </Alert>
            ) : eligible.length === 1 &&
              draft.scopes.length === 1 &&
              draft.scopes[0]?.toLowerCase() === eligible[0]?.tenantId.toLowerCase() ? (
              <p className="text-body text-fg-secondary">
                Đăng trong <strong className="font-semibold text-fg">{eligible[0]?.name}</strong>
              </p>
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
            <p className="text-caption text-fg-secondary">
              Bài đăng chỉ hiển thị cho hội viên trong hiệp hội đã chọn.
            </p>
            {errors.scopes ? (
              <p role="alert" className="text-caption text-danger">
                {errors.scopes}
              </p>
            ) : null}
          </fieldset>
          <TradeFields
            value={draft.trade}
            onChange={(trade) => setDraft({ ...draft, trade })}
            errors={Object.fromEntries(
              Object.entries(errors)
                .filter(([key]) => key.startsWith('trade.'))
                .map(([key, value]) => [key.slice(6), value]),
            )}
            buying={draft.needType === 'BUY'}
            disabled={save.pending}
          />
          <PostExpiryFields
            custom={draft.customExpiry}
            value={draft.expiresAt}
            onChange={(customExpiry, expiresAt) => setDraft({ ...draft, customExpiry, expiresAt })}
            error={errors.expiresAt}
            disabled={save.pending}
            published={!!need && need.status !== 'DRAFT'}
          />
          {failure ? (
            <Alert
              tone="danger"
              action={
                conflict ? (
                  <Button type="button" variant="outline" onClick={onReload}>
                    Tải lại phiên bản mới
                  </Button>
                ) : undefined
              }
            >
              {failure}
              {conflict
                ? ' Nội dung bạn nhập đang được giữ. Tải lại sẽ thay bằng dữ liệu mới nhất.'
                : ''}
            </Alert>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <span className="text-caption text-fg-secondary">
              Chỉ tiêu đề và mô tả là nội dung bắt buộc.
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => void navigate(-1)}>
                Hủy
              </Button>
              <Button type="submit" loading={save.pending}>
                {need ? 'Lưu thay đổi' : 'Lưu bản nháp'}
              </Button>
            </div>
          </div>
        </fieldset>
      </form>
    </Panel>
  );
}
