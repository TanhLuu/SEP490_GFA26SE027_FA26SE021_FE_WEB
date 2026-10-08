import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PagedList, ResourceView, When } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { OpportunitySummary } from '../../components/OpportunitySummary';
import {
  NEED_TYPES,
  OPPORTUNITY_SOURCE_TYPES,
  type ConnectionSourceType,
  type ConnectionView,
  type SavedObjectType,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  connectionStatus,
  NEED_TYPE_LABELS,
  NEED_VISIBILITY_LABELS,
  needStatus,
  opportunityStatus,
  OPPORTUNITY_VISIBILITY_LABELS,
  SOURCE_TYPE_LABELS,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

const PAGE_SIZE = 20;
const crumbs = (label: string) => [{ label: 'Giao thương', to: networkingPaths.home }, { label }];

function SearchBar({
  value,
  onSearch,
  placeholder,
  children,
}: {
  value: string;
  onSearch: (keyword: string) => void;
  placeholder: string;
  children?: React.ReactNode;
}) {
  const [draft, setDraft] = useState(value);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(draft.trim());
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-wrap items-end gap-3 p-5 pb-0">
      <div className="min-w-60 flex-1">
        <TextField
          label="Từ khóa"
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
        />
      </div>
      {children}
      <Button type="submit" variant="outline">
        Tìm
      </Button>
    </form>
  );
}

// ── Company directory ─────────────────────────────────────────────────────────────────────

/** `/business/networking/companies`: B2B directory of the selected association (BO only). */
export function CompanyDirectoryPage() {
  const { tenantId, tenantName } = useOwnerScope();
  const [query, setQuery] = useState({ keyword: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.companies(
        tenantId,
        { page: query.page, pageSize: PAGE_SIZE, keyword: query.keyword },
        signal,
      ),
    [tenantId, query],
  );
  const companies = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Danh bạ doanh nghiệp"
        description={`Doanh nghiệp hội viên của ${tenantName} có hồ sơ giao thương hiển thị với bạn.`}
        breadcrumbs={crumbs('Danh bạ')}
      />
      <Panel flush>
        <SearchBar
          value={query.keyword}
          placeholder="Tên, mô tả, năng lực…"
          onSearch={(keyword) => setQuery({ keyword, page: 1 })}
        />
        <ResourceView resource={companies} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={companies.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{
                icon: 'business',
                title: 'Không có doanh nghiệp phù hợp',
                description: 'Chỉ hiển thị doanh nghiệp đang hoạt động cho phép hiển thị hồ sơ.',
              }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((company) => (
                    <li
                      key={company.companyId}
                      className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{company.displayName}</p>
                        {company.description ? (
                          <p className="line-clamp-2 text-body text-fg-secondary">
                            {company.description}
                          </p>
                        ) : null}
                        {company.industries.length > 0 ? (
                          <p className="text-caption text-fg-muted">
                            {company.industries.map((item) => item.industryName).join(' · ')}
                          </p>
                        ) : null}
                      </div>
                      <Link
                        className={buttonClassName('outline')}
                        to={networkingPaths.company(company.companyId)}
                      >
                        Xem hồ sơ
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

/** `/business/networking/companies/:companyId`: profile plus a DIRECT connection request. */
export function CompanyProfilePage() {
  const { companyId: targetId = '' } = useParams();
  const { tenantId, companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.company(tenantId, targetId, signal),
    [tenantId, targetId],
  );
  const profile = useAsyncResource(loader);
  const isOwn = targetId.toLowerCase() === companyId.toLowerCase();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <ResourceView
        resource={profile}
        describe={(error) =>
          b2bErrorMessage(error, {
            notFound: 'Hồ sơ doanh nghiệp không hiển thị với bạn trong hiệp hội này.',
          })
        }
      >
        {(company) => (
          <>
            <PageHeader
              title={company.displayName}
              description={company.description ?? undefined}
              breadcrumbs={[
                { label: 'Giao thương', to: networkingPaths.home },
                { label: 'Danh bạ', to: networkingPaths.directory },
                { label: company.displayName },
              ]}
            />
            <Panel title="Ngành nghề và năng lực">
              <DetailList
                items={[
                  {
                    label: 'Ngành nghề',
                    wide: true,
                    value: company.industries
                      .map((item) => `${item.industryName}${item.isPrimary ? ' (chính)' : ''}`)
                      .join(', '),
                  },
                  {
                    label: 'Năng lực',
                    wide: true,
                    value:
                      company.capabilities.length > 0 ? (
                        <ul className="list-disc pl-5">
                          {company.capabilities.map((item) => (
                            <li key={item.capabilityId}>
                              <strong>{item.name}</strong>
                              {item.description ? ` — ${item.description}` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : null,
                  },
                ]}
              />
            </Panel>
            {isOwn ? null : (
              <Panel
                title="Kết nối"
                description="Gửi lời mời kết nối trực tiếp trong hiệp hội đang chọn."
              >
                <ConnectRequest targetCompanyId={company.companyId} sourceType="DIRECT" />
              </Panel>
            )}
          </>
        )}
      </ResourceView>
    </div>
  );
}

/** Connection request with an explicit provenance; the Backend validates context and membership. */
export function ConnectRequest({
  targetCompanyId,
  sourceType,
  sourceRefId = null,
}: {
  targetCompanyId: string;
  sourceType: ConnectionSourceType;
  sourceRefId?: string | null;
}) {
  const { companyId, tenantId } = useOwnerScope();
  const navigate = useNavigate();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<ConnectionView | null>(null);
  const request = useSubmitAction((signal) =>
    b2bOwnerApi.requestConnection(
      companyId,
      { targetCompanyId, tenantId, sourceType, sourceRefId, reason: reason.trim() || null },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const outcome = await request.run();
    if (outcome.status === 'success') setSent(outcome.value);
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  if (sent) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge {...connectionStatus(sent.status)} />
        <span className="text-body text-fg-secondary">
          {sent.status === 'PENDING'
            ? 'Đã gửi lời mời kết nối.'
            : 'Hai doanh nghiệp đã có kết nối.'}
        </span>
        <Button
          variant="outline"
          onClick={() => void navigate(networkingPaths.connection(sent.connectionId))}
        >
          Xem kết nối
        </Button>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <TextAreaField
        label="Lời nhắn (không bắt buộc)"
        value={reason}
        maxLength={4000}
        rows={3}
        onChange={(event) => setReason(event.target.value)}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" loading={request.pending}>
          Gửi lời mời kết nối
        </Button>
      </div>
    </form>
  );
}

/** Save a discoverable need/opportunity to the Company's shortlist. */
function SaveButton({ objectType, objectId }: { objectType: SavedObjectType; objectId: string }) {
  const { companyId } = useOwnerScope();
  const [state, setState] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal) =>
    b2bOwnerApi.save(companyId, objectType, objectId, signal),
  );
  async function run() {
    setError(null);
    const outcome = await save.run();
    if (outcome.status === 'success') setState('saved');
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          loading={save.pending}
          disabled={state === 'saved'}
          onClick={() => void run()}
        >
          {state === 'saved' ? 'Đã lưu' : 'Lưu lại'}
        </Button>
        {state === 'saved' ? (
          <Link className="text-primary underline" to={networkingPaths.saved}>
            Xem danh sách đã lưu
          </Link>
        ) : null}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

// ── Need discovery ────────────────────────────────────────────────────────────────────────

/** `/business/networking/needs`: needs of other companies the Backend lets this Company discover. */
export function NeedDiscoveryPage() {
  const { tenantId, tenantName, companyId } = useOwnerScope();
  const [query, setQuery] = useState({ keyword: '', needType: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.discoverNeeds(
        tenantId,
        { page: query.page, pageSize: PAGE_SIZE, keyword: query.keyword, needType: query.needType },
        signal,
      ),
    [tenantId, query],
  );
  const needs = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nhu cầu kinh doanh"
        description={`Nhu cầu đang hiển thị với doanh nghiệp của bạn trong ${tenantName}.`}
        breadcrumbs={crumbs('Nhu cầu')}
        actions={
          <Link className={buttonClassName('outline')} to={networkingPaths.myNeeds}>
            Nhu cầu của tôi
          </Link>
        }
      />
      <Panel flush>
        <SearchBar
          value={query.keyword}
          placeholder="Tiêu đề, mô tả…"
          onSearch={(keyword) => setQuery((current) => ({ ...current, keyword, page: 1 }))}
        >
          <div className="w-52">
            <SelectField
              label="Loại nhu cầu"
              value={query.needType}
              placeholder="Tất cả"
              options={NEED_TYPES.map((value) => ({ value, label: NEED_TYPE_LABELS[value] }))}
              onChange={(event) =>
                setQuery((current) => ({ ...current, needType: event.target.value, page: 1 }))
              }
            />
          </div>
        </SearchBar>
        <ResourceView resource={needs} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={needs.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'network', title: 'Chưa có nhu cầu phù hợp' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((need) => (
                    <li
                      key={need.businessNeedId}
                      className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{need.title}</p>
                        <p className="text-caption text-fg-secondary">
                          {NEED_TYPE_LABELS[need.needType] ?? need.needType}
                          {need.companyId.toLowerCase() === companyId.toLowerCase()
                            ? ' · Nhu cầu của bạn'
                            : ''}
                          {need.validUntil ? (
                            <>
                              {' '}
                              · Hiệu lực đến <When value={need.validUntil} />
                            </>
                          ) : null}
                        </p>
                      </div>
                      <Link
                        className={buttonClassName('outline')}
                        to={networkingPaths.need(need.businessNeedId)}
                      >
                        Chi tiết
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

/** `/business/networking/needs/:needId`. */
export function NeedDetailPage() {
  const { needId = '' } = useParams();
  const { tenantId, companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.discoverNeed(tenantId, needId, signal),
    [tenantId, needId],
  );
  const need = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => {
          const own = data.companyId.toLowerCase() === companyId.toLowerCase();
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...needStatus(data.status)} />}
                breadcrumbs={[
                  { label: 'Giao thương', to: networkingPaths.home },
                  { label: 'Nhu cầu', to: networkingPaths.needs },
                  { label: data.title },
                ]}
              />
              <Panel>
                <DetailList
                  items={[
                    {
                      label: 'Loại nhu cầu',
                      value: NEED_TYPE_LABELS[data.needType] ?? data.needType,
                    },
                    {
                      label: 'Phạm vi hiển thị',
                      value: NEED_VISIBILITY_LABELS[data.visibility] ?? data.visibility,
                    },
                    { label: 'Hiệu lực từ', value: <When value={data.validFrom} /> },
                    { label: 'Hiệu lực đến', value: <When value={data.validUntil} /> },
                    {
                      label: 'Doanh nghiệp đăng',
                      value: own ? (
                        'Doanh nghiệp của bạn'
                      ) : (
                        <Link
                          className="text-primary underline"
                          to={networkingPaths.company(data.companyId)}
                        >
                          Xem hồ sơ doanh nghiệp
                        </Link>
                      ),
                    },
                    {
                      label: 'Mô tả',
                      wide: true,
                      value: <p className="whitespace-pre-line">{data.description}</p>,
                    },
                  ]}
                />
              </Panel>
              {own ? (
                <Link
                  className="text-primary underline"
                  to={networkingPaths.myNeed(data.businessNeedId)}
                >
                  Quản lý nhu cầu này
                </Link>
              ) : (
                <>
                  <Panel title="Lưu lại">
                    <SaveButton objectType="BUSINESS_NEED" objectId={data.businessNeedId} />
                  </Panel>
                  <Panel title="Kết nối với doanh nghiệp đăng nhu cầu">
                    <ConnectRequest
                      targetCompanyId={data.companyId}
                      sourceType="BUSINESS_NEED"
                      sourceRefId={data.businessNeedId}
                    />
                  </Panel>
                </>
              )}
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

// ── Opportunity discovery ────────────────────────────────────────────────────────────────

/** `/business/networking/opportunities`: open association trade opportunities visible to members. */
export function OpportunityDiscoveryPage() {
  const { tenantId, tenantName } = useOwnerScope();
  const [query, setQuery] = useState({ keyword: '', sourceType: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.opportunities(
        tenantId,
        {
          page: query.page,
          pageSize: PAGE_SIZE,
          keyword: query.keyword,
          sourceType: query.sourceType,
        },
        signal,
      ),
    [tenantId, query],
  );
  const opportunities = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cơ hội giao thương"
        description={`Cơ hội do ${tenantName} công bố cho hội viên hoặc mời riêng doanh nghiệp của bạn.`}
        breadcrumbs={crumbs('Cơ hội')}
        actions={
          <Link className={buttonClassName('outline')} to={networkingPaths.invitations}>
            Lời mời tham gia
          </Link>
        }
      />
      <Panel flush>
        <SearchBar
          value={query.keyword}
          placeholder="Tiêu đề, mô tả…"
          onSearch={(keyword) => setQuery((current) => ({ ...current, keyword, page: 1 }))}
        >
          <div className="w-52">
            <SelectField
              label="Nguồn"
              value={query.sourceType}
              placeholder="Tất cả"
              options={OPPORTUNITY_SOURCE_TYPES.map((value) => ({
                value,
                label: SOURCE_TYPE_LABELS[value],
              }))}
              onChange={(event) =>
                setQuery((current) => ({ ...current, sourceType: event.target.value, page: 1 }))
              }
            />
          </div>
        </SearchBar>
        <ResourceView resource={opportunities} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={opportunities.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'compass', title: 'Chưa có cơ hội đang mở' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li
                      key={item.tradeOpportunityId}
                      className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{item.title}</p>
                        <p className="text-caption text-fg-secondary">
                          {SOURCE_TYPE_LABELS[item.sourceType] ?? item.sourceType} ·{' '}
                          {OPPORTUNITY_VISIBILITY_LABELS[item.visibility] ?? item.visibility}
                          {item.validUntil ? (
                            <>
                              {' '}
                              · Hạn <When value={item.validUntil} />
                            </>
                          ) : null}
                        </p>
                      </div>
                      <Link
                        className={buttonClassName('outline')}
                        to={networkingPaths.opportunity(item.tradeOpportunityId)}
                      >
                        Chi tiết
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

/** `/business/networking/opportunities/:opportunityId`. */
export function OpportunityDetailPage() {
  const { opportunityId = '' } = useParams();
  const { tenantId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.opportunity(tenantId, opportunityId, signal),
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
              breadcrumbs={[
                { label: 'Giao thương', to: networkingPaths.home },
                { label: 'Cơ hội', to: networkingPaths.opportunities },
                { label: data.title },
              ]}
            />
            <OpportunitySummary opportunity={data} />
            <Panel title="Lưu lại">
              <SaveButton objectType="TRADE_OPPORTUNITY" objectId={data.tradeOpportunityId} />
            </Panel>
          </>
        )}
      </ResourceView>
    </div>
  );
}
