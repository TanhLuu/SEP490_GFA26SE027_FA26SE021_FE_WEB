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
  FilterChips,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { IndustryPicker } from '@/features/company/components/IndustryPicker';
import { PostNavigation } from '../../components/PostNavigation';
import { TradeDetails } from '../../components/TradeDetails';
import { OwnPostDetails } from '../../components/OwnPostDetails';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { NEED_TYPES, type ConnectionSourceType, type ConnectionView } from '../../model/contracts';
import {
  b2bErrorMessage,
  connectionStatus,
  NEED_TYPE_LABELS,
  needStatus,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';
import { CompanyCatalog, CompanyBusinessPosts } from '../../components/CompanyCatalog';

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
  const [industry, setIndustry] = useState<{ industryId: string; name: string }>();
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.companies(
        tenantId,
        {
          page: query.page,
          pageSize: PAGE_SIZE,
          keyword: query.keyword,
          industryId: industry?.industryId,
        },
        signal,
      ),
    [tenantId, query, industry],
  );
  const companies = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tìm doanh nghiệp"
        description={`Tìm đối tác mới trong: ${tenantName}.`}
        breadcrumbs={crumbs('Tìm doanh nghiệp')}
      />
      <Link className="self-end text-primary underline" to={networkingPaths.introductions}>
        Lời giới thiệu doanh nghiệp
      </Link>
      <Panel title="Lọc ngành nghề">
        <IndustryPicker
          value={industry}
          onChange={(value) => {
            setIndustry(value);
            setQuery((current) => ({ ...current, page: 1 }));
          }}
        />
      </Panel>
      <Panel flush>
        <SearchBar
          value={query.keyword}
          placeholder="Tên hoặc mô tả doanh nghiệp…"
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
                description: 'Các doanh nghiệp khác đang hoạt động trong hiệp hội này.',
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
                        {company.connection ? (
                          <p className="text-caption text-primary">
                            {company.connection.status === 'CONNECTED'
                              ? 'Đã kết nối'
                              : company.connection.status === 'PENDING'
                                ? company.connection.isIncoming
                                  ? 'Có lời mời đến'
                                  : 'Đã gửi lời mời'
                                : connectionStatus(company.connection.status).label}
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
                { label: 'Tìm doanh nghiệp', to: networkingPaths.directory },
                { label: company.displayName },
              ]}
            />
            <Panel title="Ngành nghề">
              <DetailList
                items={[
                  {
                    label: 'Ngành nghề',
                    wide: true,
                    value: company.industries.map((item) => item.industryName).join(', '),
                  },
                ]}
              />
            </Panel>
            <CompanyCatalog
              key={`${tenantId}:${targetId}`}
              companyId={targetId}
              tenantId={tenantId}
            />
            <CompanyBusinessPosts
              key={`posts:${tenantId}:${targetId}`}
              companyId={targetId}
              tenantId={tenantId}
            />
            {isOwn ? null : (
              <Panel
                title="Kết nối"
                description={
                  company.connection?.status === 'UNAVAILABLE'
                    ? 'Hiện không thể tiếp tục trao đổi với doanh nghiệp này.'
                    : company.connection
                      ? 'Thông tin kết nối giữa hai doanh nghiệp.'
                      : 'Gửi lời mời kết nối trực tiếp trong hiệp hội đang chọn.'
                }
              >
                {company.connection ? (
                  <Link
                    className={buttonClassName('primary')}
                    to={`${networkingPaths.connection(company.connection.connectionId)}${company.connection.status === 'CONNECTED' ? '?tab=messages' : ''}`}
                  >
                    {company.connection.status === 'CONNECTED'
                      ? 'Nhắn tin'
                      : company.connection.status === 'PENDING'
                        ? company.connection.isIncoming
                          ? 'Phản hồi lời mời'
                          : 'Đã gửi lời mời'
                        : 'Xem kết nối trước đây'}
                  </Link>
                ) : (
                  <ConnectRequest targetCompanyId={company.companyId} sourceType="DIRECT" />
                )}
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

/** Save a discoverable business post to the Company's shortlist. */
function SaveButton({ businessNeedId }: { businessNeedId: string }) {
  const { companyId } = useOwnerScope();
  const [state, setState] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal) => b2bOwnerApi.save(companyId, businessNeedId, signal));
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
        title="Bài đăng B2B"
        description={`Bài đăng đang hiển thị với doanh nghiệp của bạn trong ${tenantName}.`}
        breadcrumbs={crumbs('Bài đăng')}
        actions={
          <Link className={buttonClassName('primary')} to={networkingPaths.newNeed}>
            Đăng bài
          </Link>
        }
      />
      <PostNavigation />
      <Panel flush>
        <SearchBar
          value={query.keyword}
          placeholder="Tiêu đề, mô tả…"
          onSearch={(keyword) => setQuery((current) => ({ ...current, keyword, page: 1 }))}
        >
          <div className="self-end pb-0.5">
            <FilterChips
              label="Loại bài đăng"
              value={query.needType}
              options={[
                { value: '', label: 'Tất cả' },
                ...NEED_TYPES.map((value) => ({ value, label: NEED_TYPE_LABELS[value] })),
              ]}
              onChange={(needType) => setQuery((current) => ({ ...current, needType, page: 1 }))}
            />
          </div>
        </SearchBar>
        <ResourceView resource={needs} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={needs.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'network', title: 'Chưa có bài đăng phù hợp' }}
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
                            ? ' · Bài đăng của bạn'
                            : ''}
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <ResourceView resource={need} describe={describeB2B}>
        {(data) => {
          const own = data.companyId.toLowerCase() === companyId.toLowerCase();
          if (own)
            return (
              <OwnPostDetails
                need={data}
                onReload={need.reload}
                onChanged={(value) => need.setData(() => value)}
              />
            );
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...needStatus(data.status)} />}
                breadcrumbs={[
                  { label: 'Giao thương', to: networkingPaths.home },
                  { label: 'Bài đăng', to: networkingPaths.needs },
                  { label: data.title },
                ]}
              />
              <Panel>
                <DetailList
                  items={[
                    {
                      label: 'Kết thúc hiển thị',
                      value: <When value={data.expiresAt} />,
                    },
                    {
                      label: 'Loại bài đăng',
                      value: NEED_TYPE_LABELS[data.needType] ?? data.needType,
                    },
                    {
                      label: 'Doanh nghiệp đăng',
                      value: (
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
              <TradeDetails need={data} />
              <Panel title="Lưu lại">
                <SaveButton businessNeedId={data.businessNeedId} />
              </Panel>
              <Panel title="Kết nối với doanh nghiệp đăng bài">
                <ConnectRequest
                  targetCompanyId={data.companyId}
                  sourceType="BUSINESS_NEED"
                  sourceRefId={data.businessNeedId}
                />
              </Panel>
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}
