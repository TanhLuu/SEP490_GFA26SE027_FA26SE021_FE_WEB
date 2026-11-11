import { useEffectiveNeed } from '../model/useEffectiveNeed';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  LifecycleActions,
  When,
  type LifecycleAction,
  useBusinessCommunity,
} from '@/features/community';
import {
  buttonClassName,
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
  Alert,
  SelectField,
} from '@/shared/ui';
import { b2bOwnerApi, recommendationExplanationPath } from '../api/b2bApi';
import { RecommendationsPanel } from './RecommendationsPanel';
import { PostNavigation } from './PostNavigation';
import { TradeDetails } from './TradeDetails';
import { useOwnerScope } from '../model/ownerScope';
import type { BusinessNeedView } from '../model/contracts';
import {
  b2bErrorMessage,
  isVersionConflict,
  NEED_TYPE_LABELS,
  needStatus,
} from '../model/b2bModel';
import { networkingPaths } from '../networkingPaths';

function needActions(companyId: string, need: BusinessNeedView): LifecycleAction[] {
  const run = (command: 'activate' | 'pause' | 'close') => (signal: AbortSignal) =>
    b2bOwnerApi.transitionNeed(companyId, need.businessNeedId, command, need.version, signal);
  const actions: LifecycleAction[] = [];
  if ((need.status === 'DRAFT' || need.status === 'PAUSED') && need.productCategory) {
    actions.push({
      key: 'activate',
      label: need.status === 'DRAFT' ? 'Công bố' : 'Hiển thị lại',
      variant: 'primary',
      run: run('activate'),
    });
  }
  if (need.status === 'ACTIVE' || need.status === 'PAUSED') {
    actions.push({
      key: 'renew-display',
      label: 'Gia hạn theo mặc định',
      confirm: {
        title: 'Gia hạn hiển thị?',
        description:
          'Thời hạn được tính lại từ hôm nay theo cấu hình hiện tại. Bài tạm dừng vẫn giữ trạng thái tạm dừng.',
        confirmLabel: 'Gia hạn',
      },
      run: (signal) =>
        b2bOwnerApi.renewDisplay(companyId, need.businessNeedId, need.version, signal),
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

/** The same owner detail from discovery and own posts. */
export function OwnPostDetails({
  need: storedNeed,
  onChanged,
  onReload,
}: {
  need: BusinessNeedView;
  onChanged: (value: BusinessNeedView) => void;
  onReload: () => void;
}) {
  const need = useEffectiveNeed(storedNeed);
  const { companyId, tenantId } = useOwnerScope();
  const { hash } = useLocation();
  const matchingSection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hash === '#partners') matchingSection.current?.scrollIntoView?.({ block: 'start' });
  }, [hash, need.businessNeedId]);
  const { associations } = useBusinessCommunity();
  const editable = ['DRAFT', 'ACTIVE', 'PAUSED'].includes(need.status);
  const scopeName = (id: string) =>
    associations.find((item) => item.tenantId.toLowerCase() === id.toLowerCase())?.name ??
    'Hiệp hội khác';
  const actions = needActions(companyId, need);
  return (
    <>
      <PageHeader
        title={need.title}
        meta={<StatusBadge {...needStatus(need.status)} />}
        description="Bài đăng của doanh nghiệp bạn"
        breadcrumbs={[
          { label: 'Bài đăng B2B', to: networkingPaths.needs },
          { label: 'Bài của tôi', to: networkingPaths.myNeeds },
          { label: need.title },
        ]}
        actions={
          <>
            {need.status === 'ACTIVE' ? (
              <a className={buttonClassName('primary')} href="#partners">
                Xem đối tác phù hợp
              </a>
            ) : null}
            {need.status === 'CLOSED' ? (
              <Link
                className={buttonClassName('primary')}
                to={`${networkingPaths.newNeed}?copyFrom=${encodeURIComponent(need.businessNeedId)}`}
              >
                Đăng lại
              </Link>
            ) : null}
            {editable ? (
              <Link
                className={buttonClassName(need.status === 'ACTIVE' ? 'outline' : 'primary')}
                to={networkingPaths.editNeed(need.businessNeedId)}
              >
                Chỉnh sửa
              </Link>
            ) : null}
          </>
        }
      />
      <PostNavigation ownPost />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Nội dung bài đăng">
            <div className="self-start">
              <StatusBadge label={NEED_TYPE_LABELS[need.needType]} tone="info" />
            </div>
            <p className="whitespace-pre-line break-words text-body text-fg">{need.description}</p>
          </Panel>
          <TradeDetails need={need} />
          <div ref={matchingSection} id="partners" className="scroll-mt-6">
            <NeedRecommendations
              key={`${need.businessNeedId}:${tenantId}:${need.associationScopeTenantIds.join(',')}`}
              companyId={companyId}
              need={need}
              scopeName={scopeName}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Thông tin bài đăng">
            <DetailList
              items={[
                {
                  label: 'Danh mục sản phẩm',
                  wide: true,
                  value: need.productCategory
                    ? [need.productCategory.parentName, need.productCategory.name]
                        .filter(Boolean)
                        .join(' › ')
                    : 'Chưa phân loại',
                },
                {
                  label: 'Hiệp hội áp dụng',
                  wide: true,
                  value: need.associationScopeTenantIds.map(scopeName).join(', '),
                },
                {
                  label: 'Kết thúc hiển thị',
                  wide: true,
                  value: need.expiresAt ? <When value={need.expiresAt} /> : 'Đặt khi công bố',
                },
                { label: 'Tạo lúc', wide: true, value: <When value={need.createdAt} /> },
                { label: 'Cập nhật', wide: true, value: <When value={need.updatedAt} /> },
              ]}
            />
          </Panel>
          <Panel title="Quản lý hiển thị">
            {!need.productCategory && editable ? (
              <Alert tone="warning">
                Chọn danh mục để kích hoạt tin. Mở Chỉnh sửa và lưu danh mục trước khi công bố.
              </Alert>
            ) : null}
            {actions.length > 0 ? (
              <LifecycleActions
                actions={actions}
                describe={(error) => {
                  if (isVersionConflict(error)) onReload();
                  return b2bErrorMessage(error);
                }}
                onDone={(_, result) => onChanged(result as BusinessNeedView)}
              />
            ) : (
              <p className="text-body text-fg-secondary">Bài đăng đã kết thúc.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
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
  const { tenantId: selectedTenant } = useOwnerScope();
  const [tenantId, setTenantId] = useState(
    scopes.includes(selectedTenant) ? selectedTenant : (scopes[0] ?? ''),
  );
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
    need.status !== 'ACTIVE'
      ? need.status === 'DRAFT'
        ? 'Công bố bài đăng để nhận gợi ý đối tác.'
        : need.status === 'PAUSED'
          ? 'Hiển thị lại bài đăng để tiếp tục nhận gợi ý đối tác.'
          : 'Bài đăng đã kết thúc nên không còn cập nhật đối tác phù hợp.'
      : !tenantId
        ? 'Chọn hiệp hội áp dụng cho bài đăng để nhận gợi ý đối tác.'
        : null;
  return (
    <RecommendationsPanel
      key={tenantId}
      realtimeCompanyId={companyId}
      explanation={{
        tenantId,
        path: (id) => recommendationExplanationPath(companyId, needId, id),
      }}
      title="Đối tác phù hợp"
      description="AI matching tìm doanh nghiệp phù hợp với bài đăng này trong từng hiệp hội. Xem lý do và hồ sơ trước khi kết nối."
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
