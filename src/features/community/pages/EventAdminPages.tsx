import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterTabs, ListPanel, ListToolbar, RowIconButton } from '@/shared/ui/ListToolbar';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { communityAdminPaths } from '../communityPaths';
import {
  CommunityStatus,
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { useCommunityTime } from '../hooks/useCommunityTime';
import { EditorPage } from '../components/EditorLayout';

import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  buttonClassName,
  DataTable,
  DetailHeader,
  Icon,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { eventApi } from '../api/eventApi';
import { EventForm } from '../components/EventForm';
import { EventScheduleList } from '../components/EventScheduleList';
import { VenueQrButton } from '../components/VenueQrPanel';
import { DetailColumns, DetailFacts } from '../components/DetailFacts';
import { safeExternalUrl } from '@/shared/utils/externalUrl';
import {
  type EventCommand,
  type EventDto,
  EVENT_STATUSES,
  type EventStatus,
} from '../model/eventContracts';
import {
  availableEventCommands,
  EVENT_VISIBILITY_LABELS,
  eventDisplayStatus,
  eventStatus,
} from '../model/eventModel';
import { draftExpired } from '../model/labels';
import { RegistrationList, CheckInRegistrations } from '../components/EventRegistrations';
import { EventFeeRefundPanel } from '../components/EventFeeRefundPanel';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { useAuth } from '@/core/auth';
import { PAGE_SIZE, EVENT_ERRORS } from '../model/eventLabels';

/** `/association/community/events`. */
export function EventListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const navigate = useNavigate();
  const now = useCommunityTime();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [status, setStatus] = useState<EventStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.list(tenantId, { page, pageSize, status: status || undefined }, signal),
    [tenantId, page, pageSize, status],
  );
  const events = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.eventManage);
  return (
    <ManagementWorkspace
      category="Cộng đồng"
      icon="events"
      header={<PageHeader title="Sự kiện" description="Lịch, địa điểm và đăng ký tham dự." />}
    >
      <ListPanel label="Sự kiện">
        <FilterTabs
          label="Trạng thái sự kiện"
          value={status}
          options={[
            ['', 'Tất cả'],
            ...EVENT_STATUSES.map((value) => [value, eventStatus(value).label] as const),
          ]}
          onChange={(value) => {
            setStatus(value as EventStatus | '');
            setPage(1);
          }}
        />
        <ListToolbar>
          <p className="text-[13px] text-fg-secondary">Bấm một dòng để xem chi tiết.</p>
          {canManage ? (
            <div className="ml-auto">
              <Link className={buttonClassName('primary')} to={communityAdminPaths.newEvent}>
                <Icon name="plus" className="h-4 w-4" />
                Tạo sự kiện
              </Link>
            </div>
          ) : null}
        </ListToolbar>
        <ResourceView resource={events} errorCopy={EVENT_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={events.status === 'loading'}
              onPage={setPage}
              pageSize={pageSize}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              empty={{
                icon: 'events',
                title: status ? 'Không có sự kiện ở trạng thái này' : 'Chưa có sự kiện nào',
                description:
                  'Tạo sự kiện, bổ sung lịch trình và kiểm tra thông tin trước khi công bố.',
              }}
            >
              {(items) => (
                <DataTable
                  caption="Sự kiện"
                  rows={items}
                  rowKey={(item) => item.eventId}
                  onRowClick={(item) => navigate(communityAdminPaths.event(item.eventId))}
                  columns={[
                    {
                      header: 'Sự kiện',
                      cell: (item) => (
                        <div className="min-w-0">
                          <Link
                            to={communityAdminPaths.event(item.eventId)}
                            className="line-clamp-1 font-semibold text-fg hover:text-primary"
                          >
                            {item.title}
                          </Link>
                          <p className="line-clamp-1 text-xs text-fg-secondary">
                            {item.eventFormat === 'ONLINE'
                              ? 'Trực tuyến'
                              : ['Trực tiếp', item.venueName || item.addressText]
                                  .filter(Boolean)
                                  .join(' · ')}
                          </p>
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (item) => (
                        <CommunityStatus
                          status={eventDisplayStatus(item)}
                          expired={draftExpired(item.status, item.startsAt, now)}
                        />
                      ),
                    },
                    {
                      header: 'Bắt đầu',
                      hideOnMobile: true,
                      cell: (item) => <When value={item.startsAt} />,
                    },
                    {
                      header: 'Đăng ký',
                      hideOnMobile: true,
                      cell: (item) =>
                        item.registeredCount === undefined ? (
                          '—'
                        ) : (
                          <span className="tabular-nums">
                            {item.registeredCount.toLocaleString('vi-VN')}
                            {item.capacity ? ` / ${item.capacity.toLocaleString('vi-VN')}` : ''}
                          </span>
                        ),
                    },
                    {
                      header: 'Đối tượng & phí',
                      hideOnMobile: true,
                      cell: (item) => (
                        <span className="text-fg-secondary">
                          {EVENT_VISIBILITY_LABELS[item.visibility]} ·{' '}
                          {item.paymentRequired ? 'Có phí' : 'Miễn phí'}
                        </span>
                      ),
                    },
                    {
                      header: '',
                      align: 'right',
                      cell: (item) => (
                        <RowIconButton
                          icon="chevronRight"
                          label={`Xem sự kiện ${item.title}`}
                          onClick={() => navigate(communityAdminPaths.event(item.eventId))}
                        />
                      ),
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </ListPanel>
    </ManagementWorkspace>
  );
}

function eventConfirmation(command: EventCommand, event: EventDto): string {
  switch (command) {
    case 'publish': {
      const opens = formatDateTime(event.registrationOpensAt);
      const schedule = opens ? 'Đăng ký mở lúc ' + opens + '.' : 'Đăng ký mở ngay khi công bố.';
      return schedule + ' Sau khi công bố, bạn không thể đổi hình thức, phí và đối tượng tham gia.';
    }
    case 'close':
      return (
        'Sau khi đóng, sự kiện không nhận thêm đăng ký và không thể mở đăng ký lại. Đăng ký trong danh sách chờ sẽ bị hủy và người liên quan nhận thông báo. Đăng ký đã xác nhận được giữ nguyên.' +
        (event.paymentRequired
          ? ' Đăng ký đang chờ thanh toán vẫn thanh toán được đến hết thời gian giữ chỗ.'
          : '')
      );
    case 'confirm-held':
      return 'Hệ thống không có dữ liệu điểm danh của sự kiện này. Sau khi xác nhận, sự kiện chuyển sang đã kết thúc, phí đã thu được giữ nguyên và doanh nghiệp đã thanh toán được thông báo. Bạn chịu trách nhiệm về tính chính xác của xác nhận này. Nếu sự kiện không diễn ra, hãy hủy sự kiện rồi ghi nhận hoàn phí (hiệp hội tự chuyển khoản bên ngoài).';
    case 'cancel': {
      const message = 'Sự kiện và mọi đăng ký sẽ bị hủy. Người đã đăng ký sẽ nhận thông báo.';
      return event.paymentRequired ? message + ' ' + PAID_EVENT_CANCEL_NOTE : message;
    }
  }
}

/** Fees go straight to the association's account and BizConnect does not refund them. */
const PAID_EVENT_CANCEL_NOTE =
  'Hóa đơn chưa thanh toán sẽ bị hủy. Khoản phí đã thanh toán đã chuyển vào tài khoản của hiệp hội và không được hoàn qua BizConnect; hiệp hội tự hoàn cho doanh nghiệp rồi ghi nhận ở mục Theo dõi hoàn phí.';

/** `/association/community/events/:eventId`. */
export function EventDetailPage() {
  const { eventId = '' } = useParams();
  const { tenantId, allows, suspended, isAdmin } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.get(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const event = useAsyncResource(loader);
  const { data: detail, reload, status } = event;
  useEffect(() => {
    if (status !== 'success' || detail?.status !== 'CANCELLING') return;
    const timer = window.setTimeout(() => reload(), 5000);
    return () => window.clearTimeout(timer);
  }, [detail, reload, status]);
  const now = useCommunityTime();
  const canManage = allows(COMMUNITY_PERMISSIONS.eventManage);
  const canSeeAttendees =
    allows(COMMUNITY_PERMISSIONS.eventRead) || allows(COMMUNITY_PERMISSIONS.eventAttendanceRead);

  return (
    <div className="flex w-full flex-col gap-6">
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) => {
          // While suspended the administrator can still cancel an event or say that it took place.
          const commands = availableEventCommands(data, now).filter(
            ({ command }) =>
              (canManage ||
                (suspended && isAdmin && ['cancel', 'confirm-held'].includes(command))) &&
              (command !== 'confirm-held' || isAdmin),
          );
          const actions: LifecycleAction[] = commands.map(({ command, label }) => ({
            key: command,
            label,
            variant:
              command === 'cancel'
                ? 'danger'
                : command === 'publish' || command === 'confirm-held'
                  ? 'primary'
                  : 'outline',
            confirm: {
              title: `${label}: “${data.title}”?`,
              description: eventConfirmation(command, data),
              confirmLabel: label,
              danger: command === 'cancel',
            },
            reason:
              command === 'cancel'
                ? { label: 'Lý do hủy', required: data.status !== 'DRAFT' }
                : undefined,
            run: (signal, reason) =>
              eventApi.transition(tenantId, data.eventId, command, data.version, signal, reason),
          }));
          return (
            <>
              <DetailHeader
                back={{ to: communityAdminPaths.events, label: 'Quay lại danh sách sự kiện' }}
                title={data.title}
                wrapTitle
                status={
                  <CommunityStatus
                    status={eventDisplayStatus(data)}
                    expired={draftExpired(data.status, data.startsAt, now)}
                  />
                }
                meta={
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span>
                      Bắt đầu: <When value={data.startsAt} />
                    </span>
                    <span> · {data.eventFormat === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'}</span>
                    {data.venueName || data.addressText ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{data.venueName || data.addressText}</span>
                      </>
                    ) : null}
                  </span>
                }
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {canSeeAttendees && data.status !== 'DRAFT' ? (
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.attendees(data.eventId)}
                      >
                        Đăng ký & điểm danh
                      </Link>
                    ) : null}
                    {canManage &&
                    (data.status === 'DRAFT' ||
                      (['PUBLISHED', 'OPEN', 'CLOSED'].includes(data.status) &&
                        now < Date.parse(data.endsAt))) ? (
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.editEvent(data.eventId)}
                      >
                        Chỉnh sửa
                      </Link>
                    ) : null}
                    <LifecycleActions
                      actions={actions}
                      errorCopy={EVENT_ERRORS}
                      onDone={() => event.reload()}
                    />
                  </div>
                }
              />
              {draftExpired(data.status, data.startsAt, now) && (
                <Alert tone="warning">
                  Đã quá giờ bắt đầu. Vui lòng cập nhật thời gian trước khi công bố sự kiện.
                </Alert>
              )}
              {draftExpired(data.status, data.registrationClosesAt, now) &&
                !draftExpired(data.status, data.startsAt, now) && (
                  <Alert tone="warning">
                    Đã hết hạn đăng ký. Hãy sửa giờ đóng đăng ký trước khi công bố.
                  </Alert>
                )}
              {data.status === 'PUBLISHED' &&
                !data.registrationOpensAt &&
                now < Date.parse(data.startsAt) && (
                  <Alert tone="warning">
                    Sự kiện đã công bố trước đây chưa mở đăng ký. Hãy chỉnh sửa và chọn giờ mở đăng
                    ký.
                  </Alert>
                )}
              {data.awaitingOutcome ? (
                <Alert tone="warning" title="Chờ xác nhận sự kiện">
                  Sự kiện có thu phí đã kết thúc trong lúc hiệp hội tạm đình chỉ và chưa có ai điểm
                  danh. Quản trị hiệp hội xác nhận đã tổ chức, hoặc hủy sự kiện rồi ghi nhận hoàn
                  phí (hiệp hội tự chuyển khoản bên ngoài).
                </Alert>
              ) : null}
              {data.status === 'CANCELLING' && (
                <Alert tone="warning" title="Đang hủy sự kiện">
                  Hệ thống đang đối chiếu hóa đơn và sẽ tự thử lại nếu cần. Danh sách hoàn phí sẽ có
                  sau khi hủy xong.
                </Alert>
              )}
              {data.status === 'CANCELLED' && data.paymentRequired && canSeeAttendees ? (
                <Alert tone="info" title="Sự kiện có phí đã hủy">
                  Hiệp hội tự hoàn phí cho doanh nghiệp đã thanh toán, sau đó ghi nhận ở mục{' '}
                  <Link
                    className="text-primary underline"
                    to={communityAdminPaths.feeRefunds(data.eventId)}
                  >
                    Theo dõi hoàn phí
                  </Link>
                  .
                </Alert>
              ) : null}
              <DetailColumns
                asideLabel="Thông tin sự kiện"
                main={
                  <Panel title="Giới thiệu và chương trình">
                    {data.description ? (
                      <p className="whitespace-pre-wrap break-words text-body text-fg">
                        {data.description}
                      </p>
                    ) : null}
                    <div className={data.description ? 'border-t border-border pt-2' : undefined}>
                      <EventScheduleList schedule={data.schedule} compact />
                    </div>
                  </Panel>
                }
                aside={
                  <Panel title="Thông tin sự kiện">
                    <EventFacts
                      event={data}
                      attendeesTo={
                        canSeeAttendees && data.status !== 'DRAFT'
                          ? communityAdminPaths.attendees(data.eventId)
                          : undefined
                      }
                    />
                  </Panel>
                }
              />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** Date, registration window, audience, capacity, fee and place as compact rows. */
function EventFacts({ event, attendeesTo }: { event: EventDto; attendeesTo?: string }) {
  const joinUrl = safeExternalUrl(event.onlineUrl);
  const registered =
    event.registeredCount == null
      ? null
      : event.capacity == null
        ? `${event.registeredCount} người`
        : `${event.registeredCount} / ${event.capacity} chỗ`;
  return (
    <DetailFacts
      items={[
        ...(event.cancellationReason
          ? [{ label: 'Lý do hủy', value: event.cancellationReason }]
          : []),
        { label: 'Bắt đầu', value: <When value={event.startsAt} /> },
        { label: 'Kết thúc', value: <When value={event.endsAt} /> },
        {
          label: 'Mở đăng ký',
          value: event.registrationOpensAt ? (
            <When value={event.registrationOpensAt} />
          ) : event.status === 'PUBLISHED' ? (
            'Chưa hẹn giờ'
          ) : (
            'Ngay khi công bố'
          ),
        },
        {
          label: 'Đóng đăng ký',
          value: event.registrationClosesAt ? (
            <When value={event.registrationClosesAt} />
          ) : (
            'Trước giờ bắt đầu'
          ),
        },
        { label: 'Đối tượng', value: EVENT_VISIBILITY_LABELS[event.visibility] },
        { label: 'Sức chứa', value: event.capacity ? `${event.capacity} chỗ` : 'Không giới hạn' },
        {
          label: 'Đã xác nhận',
          value:
            registered != null && attendeesTo ? (
              <Link className="text-primary underline" to={attendeesTo}>
                {registered}
              </Link>
            ) : (
              registered
            ),
        },
        ...(event.paymentRequired && (event.pendingPaymentCount ?? 0) > 0
          ? [{ label: 'Giữ chỗ chờ thanh toán', value: event.pendingPaymentCount }]
          : []),
        ...((event.waitlistedCount ?? 0) > 0
          ? [{ label: 'Danh sách chờ', value: event.waitlistedCount }]
          : []),
        {
          label: 'Phí tham gia',
          value: event.paymentRequired
            ? event.feeAmount == null
              ? 'Chưa có thông tin phí'
              : new Intl.NumberFormat('vi-VN').format(event.feeAmount) + ' đ'
            : 'Miễn phí',
        },
        {
          label: 'Hình thức tổ chức',
          value: event.eventFormat === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp',
        },
        ...(event.eventFormat === 'ONLINE'
          ? []
          : [
              { label: 'Địa điểm', value: event.venueName },
              { label: 'Địa chỉ', value: event.addressText },
            ]),
        ...(event.onlineUrl
          ? [
              {
                label: 'Liên kết họp',
                value: joinUrl ? (
                  <a
                    href={joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-primary underline"
                  >
                    Mở liên kết
                  </a>
                ) : (
                  event.onlineUrl
                ),
              },
            ]
          : []),
      ]}
    />
  );
}

/** `/association/community/events/new` and `/:eventId/edit`: drafts, and published events until they end. */
export function EventEditorPage() {
  const { eventId } = useParams();
  const { tenantId } = useCommunityAuthority();
  const navigate = useNavigate();
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventId ? eventApi.get(tenantId, eventId, signal) : Promise.resolve(null),
    [tenantId, eventId],
  );
  const event = useAsyncResource(loader);
  const now = useCommunityTime();
  return (
    <EditorPage
      title={eventId ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện'}
      description={
        event.data && event.data.status !== 'DRAFT'
          ? 'Hình thức, phí và đối tượng đã được cố định khi công bố. Người đăng ký sẽ nhận thông báo nếu thời gian, địa điểm hoặc liên kết thay đổi.'
          : 'Sự kiện được lưu ở trạng thái nháp. Công bố là bước riêng trên trang chi tiết.'
      }
      backTo={eventId ? communityAdminPaths.event(eventId) : communityAdminPaths.events}
      backLabel={eventId ? 'sự kiện' : 'danh sách sự kiện'}
    >
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) =>
          data &&
          data.status !== 'DRAFT' &&
          (!['PUBLISHED', 'OPEN', 'CLOSED'].includes(data.status) ||
            now >= Date.parse(data.endsAt)) ? (
            <Alert tone="warning" title="Sự kiện đã kết thúc hoặc đã hủy">
              Sự kiện đã kết thúc hoặc đã hủy nên không chỉnh sửa được.{' '}
              <Link className="text-primary underline" to={communityAdminPaths.event(data.eventId)}>
                Xem sự kiện
              </Link>
            </Alert>
          ) : (
            <EventForm<EventDto>
              initial={data ?? {}}
              lockTerms={!!data && data.status !== 'DRAFT'}
              lockTimes={!!data && data.status !== 'DRAFT' && now >= Date.parse(data.startsAt)}
              lockRegistrationTimes={data?.status === 'CLOSED'}
              submitLabel={data && data.status !== 'DRAFT' ? 'Lưu thay đổi' : 'Lưu bản nháp'}
              errorCopy={EVENT_ERRORS}
              onSubmit={(configuration, signal) =>
                data
                  ? eventApi.update(tenantId, data.eventId, data.version, configuration, signal)
                  : eventApi.create(tenantId, configuration, signal)
              }
              onSuccess={(saved) => void navigate(communityAdminPaths.event(saved.eventId))}
              onCancel={() =>
                void navigate(
                  data ? communityAdminPaths.event(data.eventId) : communityAdminPaths.events,
                )
              }
            />
          )
        }
      </ResourceView>
    </EditorPage>
  );
}

type AttendeesTab = 'registrations' | 'refunds';

/**
 * `/association/community/events/:eventId/attendees`: registrations and attendance; a cancelled
 * paid event adds the fee-refund tab (`?tab=refunds`).
 */
export function EventAttendeesPage() {
  const { eventId = '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const { tenantId, allows, holds, suspended } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.get(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const event = useAsyncResource(loader);
  const canReadRegistrations = allows(COMMUNITY_PERMISSIONS.eventRead);
  const canReadAttendance = allows(COMMUNITY_PERMISSIONS.eventAttendanceRead);
  const now = useCommunityTime(event.data?.startsAt, event.data?.endsAt);
  const { accessContext } = useAuth();
  // Recording a refund is a money matter: the Association Admin only, staff read the table.
  const isAdmin =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  // While suspended only the administrator checks people in, and only by hand.
  const canCheckIn =
    allows(COMMUNITY_PERMISSIONS.eventCheckIn) ||
    (suspended && isAdmin && holds(COMMUNITY_PERMISSIONS.eventCheckIn));
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) => {
          const eligible = canCheckIn && ['PUBLISHED', 'OPEN', 'CLOSED'].includes(data.status);
          const beforeStart = now < Date.parse(data.startsAt);
          const inWindow = eligible && !beforeStart && now < Date.parse(data.endsAt);
          const hasRefunds =
            data.status === 'CANCELLED' && data.paymentRequired && canReadRegistrations;
          const tab: AttendeesTab =
            hasRefunds && search.get('tab') === 'refunds' ? 'refunds' : 'registrations';
          const registrations = canReadAttendance ? (
            <CheckInRegistrations
              tenantId={tenantId}
              eventId={data.eventId}
              canCheckIn={inWindow}
              isAdmin={isAdmin}
            />
          ) : canReadRegistrations ? (
            <RegistrationList tenantId={tenantId} eventId={data.eventId} />
          ) : null;
          return (
            <>
              <DetailHeader
                back={{
                  to: communityAdminPaths.event(data.eventId),
                  label: `Quay lại ${data.title}`,
                }}
                title="Đăng ký & điểm danh"
                wrapTitle
                status={<StatusBadge {...eventDisplayStatus(data)} />}
                meta={data.title}
                actions={
                  inWindow && !suspended ? (
                    <VenueQrButton key={data.eventId} tenantId={tenantId} eventId={data.eventId} />
                  ) : eligible && beforeStart ? (
                    <span>
                      Điểm danh mở lúc <When value={data.startsAt} />
                    </span>
                  ) : undefined
                }
              />
              {hasRefunds ? (
                <>
                  <DetailTabs<AttendeesTab>
                    label="Đăng ký và hoàn phí"
                    idPrefix="attendees"
                    active={tab}
                    onSelect={(next) =>
                      setSearch(next === 'refunds' ? { tab: 'refunds' } : {}, { replace: true })
                    }
                    tabs={[
                      { id: 'registrations', label: 'Đăng ký & điểm danh' },
                      { id: 'refunds', label: 'Hoàn phí' },
                    ]}
                  />
                  <div
                    id="attendees-tab-panel"
                    role="tabpanel"
                    aria-labelledby={`attendees-${tab}-tab`}
                  >
                    {tab === 'refunds' ? (
                      <EventFeeRefundPanel
                        tenantId={tenantId}
                        eventId={data.eventId}
                        canRecord={isAdmin}
                      />
                    ) : (
                      registrations
                    )}
                  </div>
                </>
              ) : (
                registrations
              )}
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}
