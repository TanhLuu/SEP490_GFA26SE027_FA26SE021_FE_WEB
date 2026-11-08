import { StatusTabs } from '@/shared/ui/SectionTabs';
import { ActivityCard } from '../components/ActivityCard';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { communityAdminPaths } from '../communityPaths';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';

import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, buttonClassName, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { eventApi } from '../api/eventApi';
import { EventForm } from '../components/EventForm';
import { EventFeePanel } from '../components/EventFee';
import { EventScheduleList } from '../components/EventScheduleList';
import { EventSummaryPanel } from '../components/EventSummaryPanel';
import { VenueQrPanel } from '../components/VenueQrPanel';
import { type EventDto, EVENT_STATUSES, type EventStatus } from '../model/eventContracts';
import { availableEventCommands, EVENT_VISIBILITY_LABELS, eventStatus } from '../model/eventModel';
import { RegistrationList, CheckInRegistrations } from '../components/EventRegistrations';
import { PAGE_SIZE, EVENT_ERRORS } from '../model/eventLabels';

/** `/association/community/events`. */
export function EventListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<EventStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.list(tenantId, { page, pageSize: PAGE_SIZE, status: status || undefined }, signal),
    [tenantId, page, status],
  );
  const events = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.eventManage);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Sự kiện"
        actions={
          canManage ? (
            <Link className={buttonClassName('primary')} to={communityAdminPaths.newEvent}>
              <span aria-hidden>+</span> Tạo sự kiện
            </Link>
          ) : undefined
        }
      />
      <StatusTabs<EventStatus | ''>
        label="Trạng thái sự kiện"
        value={status}
        options={[
          { value: '', label: 'Tất cả' },
          ...EVENT_STATUSES.map((value) => ({ value, label: eventStatus(value).label })),
        ]}
        onChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
      />
      <ResourceView resource={events} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            controlsBesideSummary
            loading={events.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'events',
              title: status ? 'Không có sự kiện ở trạng thái này' : 'Chưa có sự kiện nào',
              description:
                'Tạo sự kiện, bổ sung lịch trình và kiểm tra thông tin trước khi công bố.',
            }}
          >
            {(items) => (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((item) => {
                  const percent =
                    item.capacity && item.registeredCount !== undefined
                      ? Math.min(100, Math.round((item.registeredCount * 100) / item.capacity))
                      : null;
                  return (
                    <ActivityCard
                      key={item.eventId}
                      title={item.title}
                      to={communityAdminPaths.event(item.eventId)}
                      status={eventStatus(item.status)}
                      eyebrow={<When value={item.startsAt} />}
                    >
                      <p>
                        {item.venueName || item.addressText || 'Xem địa điểm trong chi tiết'}
                        {item.venueName && item.addressText ? ` · ${item.addressText}` : ''}
                      </p>
                      <p>
                        {EVENT_VISIBILITY_LABELS[item.visibility]} ·{' '}
                        {item.paymentRequired ? 'Có thu phí' : 'Miễn phí'}
                      </p>
                      {item.registeredCount !== undefined ? (
                        <div className="pt-2">
                          <div className="mb-2 flex justify-between gap-2">
                            <span>
                              {item.registeredCount.toLocaleString('vi-VN')}
                              {item.capacity
                                ? `/${item.capacity.toLocaleString('vi-VN')}`
                                : ''}{' '}
                              đăng ký đã xác nhận
                            </span>
                            {percent !== null ? <span>{percent}%</span> : null}
                          </div>
                          {item.capacity ? (
                            <progress
                              className="h-1.5 w-full overflow-hidden rounded-pill accent-primary"
                              value={Math.min(item.registeredCount, item.capacity)}
                              max={item.capacity}
                              aria-label={`Đăng ký ${item.title}`}
                            />
                          ) : null}
                        </div>
                      ) : null}
                    </ActivityCard>
                  );
                })}
              </div>
            )}
          </PagedList>
        )}
      </ResourceView>
    </div>
  );
}

const COMMAND_COPY: Record<string, { description: string; danger?: boolean }> = {
  publish: {
    description:
      'Sự kiện sẽ hiển thị với doanh nghiệp theo đối tượng tham gia. Cấu hình sẽ bị khóa.',
  },
  open: { description: 'Doanh nghiệp có thể bắt đầu đăng ký trong khoảng thời gian đăng ký.' },
  close: { description: 'Không nhận thêm đăng ký mới.' },
  complete: { description: 'Đánh dấu sự kiện đã kết thúc.' },
  cancel: {
    description:
      'Chỉ hủy khi chưa thu tiền. Sự kiện đã có khoản phí được thanh toán thì không thể hủy. Bạn có thể đóng đăng ký để ngừng nhận người tham dự mới.',
    danger: true,
  },
};

/** `/association/community/events/:eventId`. */
export function EventDetailPage() {
  const { eventId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.get(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const event = useAsyncResource(loader);
  const [now] = useState(() => Date.now());
  const canManage = allows(COMMUNITY_PERMISSIONS.eventManage);
  const canSeeAttendees =
    allows(COMMUNITY_PERMISSIONS.eventRead) || allows(COMMUNITY_PERMISSIONS.eventAttendanceRead);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = canManage
            ? availableEventCommands(data, now).map(({ command, label }) => ({
                key: command,
                label,
                variant:
                  command === 'cancel'
                    ? 'danger'
                    : command === 'publish' || command === 'open'
                      ? 'primary'
                      : 'outline',
                confirm: {
                  title: `${label}: “${data.title}”?`,
                  description: COMMAND_COPY[command]?.description ?? '',
                  confirmLabel: label,
                  danger: COMMAND_COPY[command]?.danger,
                },
                run: (signal) =>
                  eventApi.transition(tenantId, data.eventId, command, data.version, signal),
              }))
            : [];
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...eventStatus(data.status)} />}
                breadcrumbs={[
                  { label: 'Cộng đồng' },
                  { label: 'Sự kiện', to: communityAdminPaths.events },
                  { label: data.title },
                ]}
                actions={
                  <>
                    {canSeeAttendees && data.status !== 'DRAFT' ? (
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.attendees(data.eventId)}
                      >
                        Đăng ký & điểm danh
                      </Link>
                    ) : null}
                    {canManage && data.status === 'DRAFT' ? (
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.editEvent(data.eventId)}
                      >
                        Chỉnh sửa
                      </Link>
                    ) : null}
                  </>
                }
              />

              <LifecycleActions
                actions={actions}
                errorCopy={EVENT_ERRORS}
                onDone={(_, result) => event.setData(() => result as EventDto)}
              />
              <EventSummaryPanel event={data} />
              {data.paymentRequired ? (
                <EventFeePanel tenantId={tenantId} eventId={data.eventId} canManage={canManage} />
              ) : null}
              <Panel title="Chương trình">
                <EventScheduleList schedule={data.schedule} />
              </Panel>
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** `/association/community/events/new` and `/:eventId/edit` (DRAFT only). */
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
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={eventId ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện'}
        description="Sự kiện được lưu ở trạng thái nháp. Công bố là bước riêng trên trang chi tiết."
        breadcrumbs={[
          { label: 'Cộng đồng' },
          { label: 'Sự kiện', to: communityAdminPaths.events },
          { label: eventId ? 'Chỉnh sửa' : 'Sự kiện mới' },
        ]}
      />
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) =>
          data && data.status !== 'DRAFT' ? (
            <Alert tone="warning" title="Sự kiện đã công bố">
              Cấu hình sự kiện đã công bố không thể chỉnh sửa.{' '}
              <Link className="text-primary underline" to={communityAdminPaths.event(data.eventId)}>
                Xem sự kiện
              </Link>
            </Alert>
          ) : (
            <EventForm<EventDto>
              initial={data ?? {}}
              submitLabel="Lưu bản nháp"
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
    </div>
  );
}

/** `/association/community/events/:eventId/attendees`: registrations and attendance. */
export function EventAttendeesPage() {
  const { eventId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.get(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const event = useAsyncResource(loader);
  const canReadRegistrations = allows(COMMUNITY_PERMISSIONS.eventRead);
  const canReadAttendance = allows(COMMUNITY_PERMISSIONS.eventAttendanceRead);
  const canCheckIn = allows(COMMUNITY_PERMISSIONS.eventCheckIn);
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <ResourceView resource={event} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <>
            <PageHeader
              title="Đăng ký & điểm danh"
              description={data.title}
              meta={<StatusBadge {...eventStatus(data.status)} />}
              breadcrumbs={[
                { label: 'Cộng đồng' },
                { label: 'Sự kiện', to: communityAdminPaths.events },
                { label: data.title, to: communityAdminPaths.event(data.eventId) },
                { label: 'Đăng ký & điểm danh' },
              ]}
            />
            <Alert tone="info">
              Mỗi người đăng ký chiếm một chỗ. Chờ thanh toán cũng giữ chỗ; danh sách chờ chưa chiếm
              chỗ. Người trong danh sách chờ được đôn theo thứ tự khi có chỗ trống.
            </Alert>
            {canCheckIn ? <VenueQrPanel tenantId={tenantId} eventId={data.eventId} /> : null}
            {canReadAttendance ? (
              <CheckInRegistrations
                tenantId={tenantId}
                eventId={data.eventId}
                canCheckIn={canCheckIn}
              />
            ) : canReadRegistrations ? (
              <RegistrationList tenantId={tenantId} eventId={data.eventId} />
            ) : null}
          </>
        )}
      </ResourceView>
    </div>
  );
}
