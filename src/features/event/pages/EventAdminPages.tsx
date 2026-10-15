import { EntityName } from '@/features/directory/components/DisplayNames';
import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { communityAdminPaths } from '@/features/community/communityPaths';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '@/features/community/components/CommunityUi';
import {
  communityErrorMessage,
  type CommunityErrorCopy,
} from '@/features/community/model/communityErrors';
import { COMMUNITY_PERMISSIONS } from '@/features/community/model/permissions';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  DataTable,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { checkInApi, eventApi } from '../api/eventApi';
import { EventForm } from '../components/EventForm';
import { EventFeePanel } from '../components/EventFee';
import { EventScheduleList } from '../components/EventScheduleList';
import { EventSummaryPanel } from '../components/EventSummaryPanel';
import { VenueQrPanel } from '../components/VenueQrPanel';
import {
  REGISTRATION_STATUSES,
  type EventDto,
  type EventRegistrationDto,
  type EventSummary,
  type RegistrationCheckInDto,
  type RegistrationStatus,
} from '../model/contracts';
import {
  availableEventCommands,
  CHECK_IN_METHOD_LABELS,
  EVENT_VISIBILITY_LABELS,
  eventStatus,
  registrationStatus,
} from '../model/eventModel';

const PAGE_SIZE = 20;

const EVENT_ERRORS: CommunityErrorCopy = {
  conflict:
    'Sự kiện vừa được cập nhật ở nơi khác hoặc trạng thái hiện tại không cho phép thao tác này. Dữ liệu mới nhất đã được tải lại.',
  validation:
    'Thông tin sự kiện chưa hợp lệ: kiểm tra thời gian bắt đầu/kết thúc, khoảng đăng ký, sức chứa và liên kết trực tuyến.',
  forbidden: 'Bạn không có quyền quản lý sự kiện của hiệp hội.',
  unavailable:
    'Không thể hoàn tất vì dịch vụ liên quan (ví dụ cấu hình phí sự kiện) đang gián đoạn. Trạng thái sự kiện chưa thay đổi.',
};

/** `/association/community/events`. */
export function EventListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => eventApi.list(tenantId, { page, pageSize: PAGE_SIZE }, signal),
    [tenantId, page],
  );
  const events = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.eventManage);
  const canPlan = allows(COMMUNITY_PERMISSIONS.eventAiPlan);

  const createActions = (
    <>
      {canPlan ? (
        <Link className={buttonClassName('outline')} to={communityAdminPaths.planEvent}>
          Lên kế hoạch với AI
        </Link>
      ) : null}
      {canManage ? (
        <Link className={buttonClassName('primary')} to={communityAdminPaths.newEvent}>
          Tạo sự kiện
        </Link>
      ) : null}
    </>
  );
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Sự kiện"
        description="Sự kiện mới luôn ở trạng thái nháp. Công bố, mở và đóng đăng ký là các bước riêng."
        breadcrumbs={[{ label: 'Cộng đồng' }, { label: 'Sự kiện' }]}
        actions={createActions}
      />
      <Panel title="Danh sách sự kiện" flush>
        <ResourceView resource={events} errorCopy={EVENT_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={events.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'events',
                title: 'Chưa có sự kiện nào',
                description: 'Tạo sự kiện thủ công hoặc để AI gợi ý kế hoạch rồi bạn xác nhận.',
                action: <div className="flex flex-wrap justify-center gap-2">{createActions}</div>,
              }}
            >
              {(items) => (
                <DataTable<EventSummary>
                  caption="Sự kiện"
                  rows={items}
                  rowKey={(row) => row.eventId}
                  columns={[
                    {
                      header: 'Sự kiện',
                      cell: (row) => (
                        <div>
                          <Link
                            to={communityAdminPaths.event(row.eventId)}
                            className="font-semibold text-primary hover:underline"
                          >
                            {row.title}
                          </Link>
                          <p className="text-caption text-fg-secondary">
                            {EVENT_VISIBILITY_LABELS[row.visibility]}
                            {row.paymentRequired ? ' · Có thu phí' : ''}
                          </p>
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...eventStatus(row.status)} />,
                    },
                    { header: 'Bắt đầu', cell: (row) => <When value={row.startsAt} /> },
                    {
                      header: 'Kết thúc',
                      hideOnMobile: true,
                      cell: (row) => <When value={row.endsAt} />,
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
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
    description: 'Sự kiện bị hủy không thể khôi phục. Đăng ký hiện có vẫn được lưu để đối soát.',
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
              {data.visibility === 'TARGETED' && data.status === 'DRAFT' ? (
                <Alert tone="warning">
                  Sự kiện “Nhóm mục tiêu” chưa thể công bố vì hệ thống chưa hỗ trợ chọn đối tượng
                  cho sự kiện. Đổi sang “Chỉ hội viên” hoặc “Công khai” để công bố.
                </Alert>
              ) : null}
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
              Danh sách chỉ hiển thị thông tin hệ thống sự kiện cung cấp (mã tham chiếu đăng ký,
              doanh nghiệp, tài khoản). Tên doanh nghiệp/người tham dự chưa có trong hợp đồng dữ
              liệu này.
            </Alert>
            {canCheckIn ? <VenueQrPanel tenantId={tenantId} eventId={data.eventId} /> : null}
            {canCheckIn ? <QrCheckInPanel tenantId={tenantId} eventId={data.eventId} /> : null}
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

function RegistrationList({ tenantId, eventId }: { tenantId: string; eventId: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.registrations(
        tenantId,
        eventId,
        { page, pageSize: PAGE_SIZE, status: status || undefined },
        signal,
      ),
    [tenantId, eventId, page, status],
  );
  const registrations = useAsyncResource(loader);
  return (
    <Panel
      title="Đăng ký"
      flush
      actions={
        <div className="w-48">
          <SelectField
            label="Trạng thái"
            placeholder="Tất cả"
            value={status}
            options={REGISTRATION_STATUSES.map((value) => ({
              value,
              label: registrationStatus(value).label,
            }))}
            onChange={(changeEvent) => {
              setPage(1);
              setStatus(changeEvent.target.value as RegistrationStatus | '');
            }}
          />
        </div>
      }
    >
      <ResourceView resource={registrations} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            loading={registrations.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'members',
              title: status ? 'Không có đăng ký ở trạng thái này' : 'Chưa có đăng ký',
            }}
          >
            {(items) => (
              <DataTable<EventRegistrationDto>
                caption="Đăng ký"
                rows={items}
                rowKey={(row) => row.registrationId}
                columns={[
                  {
                    header: 'Đăng ký',
                    cell: () => <span>Đăng ký tham dự</span>,
                  },
                  {
                    header: 'Doanh nghiệp',
                    hideOnMobile: true,
                    cell: (row) => <EntityName kind="company" id={row.companyId} />,
                  },
                  {
                    header: 'Trạng thái',
                    cell: (row) => <StatusBadge {...registrationStatus(row.status)} />,
                  },
                  {
                    header: 'Đăng ký lúc',
                    hideOnMobile: true,
                    cell: (row) => <When value={row.registeredAt} />,
                  },
                ]}
              />
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

function CheckInRegistrations({
  tenantId,
  eventId,
  canCheckIn,
}: {
  tenantId: string;
  eventId: string;
  canCheckIn: boolean;
}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const [checkedIn, setCheckedIn] = useState<'' | 'true' | 'false'>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      checkInApi.registrations(
        tenantId,
        eventId,
        {
          page,
          pageSize: PAGE_SIZE,
          status: status || undefined,
          checkedIn: checkedIn === '' ? undefined : checkedIn === 'true',
        },
        signal,
      ),
    [tenantId, eventId, page, status, checkedIn],
  );
  const registrations = useAsyncResource(loader);
  return (
    <Panel
      title="Đăng ký và trạng thái điểm danh"
      flush
      actions={
        <div className="flex flex-wrap gap-3">
          <div className="w-44">
            <SelectField
              label="Đăng ký"
              placeholder="Tất cả"
              value={status}
              options={REGISTRATION_STATUSES.map((value) => ({
                value,
                label: registrationStatus(value).label,
              }))}
              onChange={(changeEvent) => {
                setPage(1);
                setStatus(changeEvent.target.value as RegistrationStatus | '');
              }}
            />
          </div>
          <div className="w-44">
            <SelectField
              label="Điểm danh"
              placeholder="Tất cả"
              value={checkedIn}
              options={[
                { value: 'true', label: 'Đã điểm danh' },
                { value: 'false', label: 'Chưa điểm danh' },
              ]}
              onChange={(changeEvent) => {
                setPage(1);
                setCheckedIn(changeEvent.target.value as '' | 'true' | 'false');
              }}
            />
          </div>
        </div>
      }
    >
      <ResourceView resource={registrations} errorCopy={EVENT_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            loading={registrations.status === 'loading'}
            onPage={setPage}
            empty={{
              icon: 'members',
              title: status || checkedIn ? 'Không có đăng ký khớp bộ lọc' : 'Chưa có đăng ký',
            }}
          >
            {(items) => (
              <DataTable<RegistrationCheckInDto>
                caption="Điểm danh"
                rows={items}
                rowKey={(row) => row.registrationId}
                columns={[
                  {
                    header: 'Đăng ký',
                    cell: () => <span>Đăng ký tham dự</span>,
                  },
                  {
                    header: 'Doanh nghiệp',
                    hideOnMobile: true,
                    cell: (row) => <EntityName kind="company" id={row.companyId} />,
                  },
                  {
                    header: 'Trạng thái',
                    cell: (row) => <StatusBadge {...registrationStatus(row.registrationStatus)} />,
                  },
                  {
                    header: 'Điểm danh',
                    cell: (row) =>
                      row.checkedIn ? (
                        <span>
                          Đã điểm danh <When value={row.checkedInAt} />
                          {row.method
                            ? ` · ${CHECK_IN_METHOD_LABELS[row.method] ?? row.method}`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-fg-secondary">Chưa điểm danh</span>
                      ),
                  },
                  {
                    header: 'Thao tác',
                    align: 'right',
                    cell: (row) =>
                      canCheckIn && !row.checkedIn && row.registrationStatus === 'CONFIRMED' ? (
                        <LifecycleActions
                          actions={[
                            {
                              key: 'manual',
                              label: 'Điểm danh thủ công',
                              confirm: {
                                title: 'Điểm danh đăng ký này?',
                                description:
                                  'Chỉ thực hiện khi đã xác minh người tham dự tại sự kiện.',
                                confirmLabel: 'Điểm danh',
                              },
                              run: (signal) =>
                                checkInApi.manual(tenantId, eventId, row.registrationId, signal),
                            },
                          ]}
                          errorCopy={{
                            conflict:
                              'Chưa đến giờ sự kiện hoặc đăng ký không đủ điều kiện điểm danh.',
                          }}
                          onDone={registrations.reload}
                        />
                      ) : null,
                  },
                ]}
              />
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

/**
 * Staff check-in from the attendee's event QR (a one-time secret the attendee shows). A handheld
 * scanner types the code into the field. Event QR codes are unrelated to business digital cards.
 */
function QrCheckInPanel({ tenantId, eventId }: { tenantId: string; eventId: string }) {
  const [token, setToken] = useState('');
  const [message, setMessage] = useState<{
    tone: 'success' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const action = useSubmitAction((signal, value: string) =>
    checkInApi.qr(tenantId, eventId, value, signal),
  );
  async function submit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const value = token.trim();
    if (!value) return;
    setMessage(null);
    const outcome = await action.run(value);
    setToken('');
    if (outcome.status === 'success') {
      setMessage(
        outcome.value.duplicate
          ? { tone: 'info', text: 'Người tham dự đã được điểm danh trước đó.' }
          : { tone: 'success', text: 'Điểm danh thành công.' },
      );
    } else if (outcome.status === 'error') {
      setMessage({
        tone: 'danger',
        text: communityErrorMessage(outcome.error, {
          validation: 'Mã QR không đúng định dạng.',
          forbidden: 'Mã QR không hợp lệ, đã hết hạn hoặc đã bị thay thế.',
          conflict: 'Chưa đến giờ sự kiện hoặc đăng ký không đủ điều kiện điểm danh.',
        }),
      });
    }
  }
  return (
    <Panel
      title="Điểm danh bằng mã QR"
      description="Quét mã QR sự kiện của người tham dự hoặc dán mã vào ô dưới đây."
    >
      <form
        noValidate
        onSubmit={(submitEvent) => void submit(submitEvent)}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-[16rem] flex-1">
          <TextField
            label="Mã QR sự kiện"
            autoComplete="off"
            value={token}
            maxLength={70}
            onChange={(changeEvent) => setToken(changeEvent.target.value)}
          />
        </div>
        <Button type="submit" loading={action.pending} disabled={!token.trim()}>
          Điểm danh
        </Button>
      </form>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
    </Panel>
  );
}
