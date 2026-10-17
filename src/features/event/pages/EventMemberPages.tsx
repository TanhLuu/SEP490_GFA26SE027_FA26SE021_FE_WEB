import { useCommunityClock } from '@/features/community/model/useCommunityClock';
import {
  EventCard,
  ParticipationFilters,
} from '@/features/community/components/ParticipationCards';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useQrDataUrl } from '@/features/auth/hooks/useQrDataUrl';
import { communityMemberPaths } from '@/features/community/communityPaths';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
} from '@/features/community/components/CommunityUi';
import {
  communityErrorMessage,
  type CommunityErrorCopy,
} from '@/features/community/model/communityErrors';
import { useBusinessCommunity } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageHeader, Panel, StatusBadge } from '@/shared/ui';
import { checkInApi, eventApi } from '../api/eventApi';
import { EventScheduleList } from '../components/EventScheduleList';
import { EventFeePayment } from '../components/EventFee';
import { EventSummaryPanel } from '../components/EventSummaryPanel';
import type { EventDto, EventRegistrationDto, TokenReceipt } from '../model/contracts';
import {
  canCancelRegistration,
  CHECK_IN_METHOD_LABELS,
  eventStatus,
  registrationStatus,
  registrationWindowOpen,
} from '../model/eventModel';

const PARTICIPANT_ERRORS: CommunityErrorCopy = {
  forbidden:
    'Doanh nghiệp không đủ điều kiện tham gia sự kiện này (ví dụ sự kiện chỉ dành cho hội viên đang hoạt động).',
  notFound: 'Sự kiện không tồn tại hoặc không hiển thị với doanh nghiệp của bạn.',
  conflict:
    'Trạng thái đăng ký vừa thay đổi hoặc sự kiện không còn nhận thao tác này. Dữ liệu đã được tải lại.',
  unavailable:
    'Không thể xác nhận tư cách hội viên lúc này vì dịch vụ liên quan đang gián đoạn. Chưa có thay đổi nào được ghi nhận — vui lòng thử lại sau.',
};

/** `/business/community/events`: events visible to the Company in the selected association. */
export function AvailableEventsPage() {
  const { current } = useBusinessCommunity();
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const view = requested === 'registered' || requested === 'past' ? requested : 'upcoming';
  const loader = useCallback(
    (signal: AbortSignal) =>
      eventApi.available(current.tenantId, { page, pageSize: 12, view }, signal),
    [current.tenantId, page, view],
  );
  const events = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sự kiện"
        description="Sự kiện hiệp hội đã công bố mà doanh nghiệp của bạn có thể tham gia."
        breadcrumbs={[{ label: 'Cộng đồng', to: communityMemberPaths.home }, { label: 'Sự kiện' }]}
      />
      <ParticipationFilters
        label="Lọc sự kiện"
        value={view}
        items={[
          { value: 'upcoming', label: 'Sắp diễn ra' },
          { value: 'registered', label: 'Đăng ký của tôi' },
          { value: 'past', label: 'Đã kết thúc / hủy' },
        ]}
        onChange={(value) => {
          setPage(1);
          setParams({ view: value });
        }}
      />
      <Panel flush>
        <ResourceView resource={events} errorCopy={PARTICIPANT_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={events.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'events',
                title: 'Chưa có sự kiện',
                description:
                  'Sự kiện hiệp hội công bố cho doanh nghiệp của bạn sẽ xuất hiện tại đây.',
              }}
            >
              {(items) => (
                <div className="grid gap-4 p-5 md:grid-cols-2">
                  {items.map((item) => (
                    <EventCard key={item.eventId} event={item} />
                  ))}
                </div>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

/** `/business/community/events/:eventId`: event details plus the Company's own registration. */
export function EventParticipationPage() {
  const { eventId = '' } = useParams();
  const { current } = useBusinessCommunity();
  const tenantId = current.tenantId;
  const eventLoader = useCallback(
    (signal: AbortSignal) => eventApi.get(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const event = useAsyncResource(eventLoader);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <ResourceView resource={event} errorCopy={PARTICIPANT_ERRORS}>
        {(data) => (
          <>
            <PageHeader
              title={data.title}
              meta={<StatusBadge {...eventStatus(data.status)} />}
              breadcrumbs={[
                { label: 'Cộng đồng', to: communityMemberPaths.home },
                { label: 'Sự kiện', to: communityMemberPaths.events },
                { label: data.title },
              ]}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="space-y-6">
                <EventSummaryPanel event={data} />
                <Panel title="Chương trình">
                  <EventScheduleList schedule={data.schedule} />
                </Panel>
              </div>
              <aside className="lg:sticky lg:top-40">
                <RegistrationPanel tenantId={tenantId} event={data} onEventStale={event.reload} />
              </aside>
            </div>
          </>
        )}
      </ResourceView>
      <Link className="text-primary underline" to={communityMemberPaths.events}>
        Về danh sách sự kiện
      </Link>
    </div>
  );
}

/** `GET registrations/me` answers 404 when the Company has not registered: that is "none", not an error. */
async function loadMyRegistration(tenantId: string, eventId: string, signal: AbortSignal) {
  try {
    return await eventApi.myRegistration(tenantId, eventId, signal);
  } catch (error) {
    if (normalizeError(error).category === 'not_found') return null;
    throw error;
  }
}

function RegistrationPanel({
  tenantId,
  event,
  onEventStale,
}: {
  tenantId: string;
  event: EventDto;
  onEventStale: () => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => loadMyRegistration(tenantId, event.eventId, signal),
    [tenantId, event.eventId],
  );
  const registration = useAsyncResource<EventRegistrationDto | null>(loader);
  const registrationStatusCode = registration.data?.status;
  const reloadRegistration = registration.reload;
  useEffect(() => {
    if (registrationStatusCode !== 'PENDING_PAYMENT' && registrationStatusCode !== 'WAITLISTED')
      return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reloadRegistration();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [registrationStatusCode, reloadRegistration]);
  const now = useCommunityClock();
  const [failure, setFailure] = useState<string | null>(null);
  const register = useSubmitAction((signal) => eventApi.register(tenantId, event.eventId, signal));

  async function submitRegistration() {
    setFailure(null);
    const outcome = await register.run();
    if (outcome.status === 'success') registration.setData(() => outcome.value);
    else if (outcome.status === 'error') {
      setFailure(communityErrorMessage(outcome.error, PARTICIPANT_ERRORS));
      // Conflicts (already registered elsewhere, registration closed) need fresh server state.
      if (normalizeError(outcome.error).category === 'conflict') {
        registration.reload();
        onEventStale();
      }
    }
  }

  return (
    <Panel title="Đăng ký của doanh nghiệp">
      <ResourceView
        resource={registration}
        errorCopy={PARTICIPANT_ERRORS}
        loadingLabel="Đang tải đăng ký…"
      >
        {(mine) => {
          const active = mine && mine.status !== 'CANCELLED';
          if (!active) {
            const open = registrationWindowOpen(event, now);
            return (
              <div className="flex flex-col gap-3">
                {mine?.status === 'CANCELLED' ? (
                  <p className="text-body text-fg-secondary">
                    Đăng ký trước đó đã hủy lúc <When value={mine.cancelledAt} />. Bạn có thể đăng
                    ký lại nếu sự kiện còn nhận đăng ký.
                  </p>
                ) : (
                  <p className="text-body text-fg-secondary">
                    Doanh nghiệp chưa đăng ký sự kiện này.
                  </p>
                )}
                {event.paymentRequired && open ? (
                  <Alert tone="info">
                    Sự kiện có thu phí: sau khi đăng ký, trạng thái là “Chờ thanh toán” cho đến khi
                    hệ thống thanh toán xác nhận.
                  </Alert>
                ) : null}
                {open ? (
                  <div>
                    <Button loading={register.pending} onClick={() => void submitRegistration()}>
                      Đăng ký tham gia
                    </Button>
                  </div>
                ) : !open ? (
                  <p className="text-body text-fg-secondary">Sự kiện hiện không nhận đăng ký.</p>
                ) : null}
                {failure ? <Alert tone="danger">{failure}</Alert> : null}
              </div>
            );
          }
          return (
            <ActiveRegistration
              tenantId={tenantId}
              event={event}
              registration={mine}
              now={now}
              onChanged={(next) => registration.setData(() => next)}
              onStale={() => {
                registration.reload();
                onEventStale();
              }}
            />
          );
        }}
      </ResourceView>
    </Panel>
  );
}

function ActiveRegistration({
  tenantId,
  event,
  registration,
  now,
  onChanged,
  onStale,
}: {
  tenantId: string;
  event: EventDto;
  registration: EventRegistrationDto;
  now: number;
  onChanged: (next: EventRegistrationDto) => void;
  onStale: () => void;
}) {
  const status = registrationStatus(registration.status);
  const { account } = useAuth();
  const { companyId } = useBusinessCommunity();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge {...status} />
        <span className="text-body text-fg-secondary">
          Đăng ký lúc <When value={registration.registeredAt} />
        </span>
      </div>
      {registration.status === 'PENDING_PAYMENT' ? (
        <>
          <Alert tone="warning" title="Chờ thanh toán">
            Chỗ của doanh nghiệp đang được giữ. Đăng ký chỉ được xác nhận sau khi hệ thống thanh
            toán ghi nhận khoản phí; trạng thái sẽ tự cập nhật.
            {registration.holdExpiresAt ? (
              <>
                {' '}
                Giữ chỗ đến <When value={registration.holdExpiresAt} />.
              </>
            ) : null}
          </Alert>
          {registration.billingInvoiceId && account ? (
            <EventFeePayment
              accountId={account.id}
              companyId={companyId}
              invoiceId={registration.billingInvoiceId}
              onPaid={onStale}
            />
          ) : (
            <p className="text-caption text-fg-muted">
              Hệ thống đang tạo hóa đơn phí tham dự. Tải lại trang sau ít phút để thanh toán.
            </p>
          )}
        </>
      ) : null}
      {registration.status === 'WAITLISTED' ? (
        <Alert tone="info">Sự kiện đã đủ chỗ. Doanh nghiệp đang trong danh sách chờ.</Alert>
      ) : null}
      {event.status === 'CANCELLED' ? (
        <Alert tone="warning">Hiệp hội đã hủy sự kiện này.</Alert>
      ) : null}
      {registration.status === 'CONFIRMED' &&
      ['PUBLISHED', 'OPEN', 'CLOSED'].includes(event.status) ? (
        <CheckInSection tenantId={tenantId} event={event} />
      ) : null}
      {event.paymentRequired && registration.status === 'CONFIRMED' ? (
        <Alert tone="info">
          Đăng ký đã thanh toán. Nếu cần hủy, vui lòng liên hệ hiệp hội để được hỗ trợ.
        </Alert>
      ) : null}
      {canCancelRegistration(event, registration, now) ? (
        <LifecycleActions
          actions={[
            {
              key: 'cancel',
              label: 'Hủy đăng ký',
              variant: 'danger',
              confirm: {
                title: 'Hủy đăng ký sự kiện?',
                description:
                  registration.status === 'PENDING_PAYMENT'
                    ? 'Chỉ hủy khi chưa nhận tiền và liên kết thanh toán đã đóng. Nếu đã chuyển tiền, vui lòng liên hệ hiệp hội để được hỗ trợ.'
                    : 'Doanh nghiệp sẽ không còn trong danh sách tham dự.',
                confirmLabel: 'Hủy đăng ký',
                danger: true,
              },
              run: (signal) =>
                eventApi.cancelMyRegistration(
                  tenantId,
                  event.eventId,
                  registration.version,
                  signal,
                ),
            },
          ]}
          errorCopy={PARTICIPANT_ERRORS}
          onDone={(_, result) => {
            if (result) onChanged(result as EventRegistrationDto);
            else onStale();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Attendance status and the participant's own event QR. The QR secret is shown once on screen and
 * never stored; issuing a new one revokes the previous code (Backend rotation).
 */
function CheckInSection({ tenantId, event }: { tenantId: string; event: EventDto }) {
  const loader = useCallback(
    async (signal: AbortSignal) =>
      (await checkInApi.myAttendance(tenantId, event.eventId, signal)) ?? null,
    [tenantId, event.eventId],
  );
  const attendance = useAsyncResource(loader);
  const [receipt, setReceipt] = useState<TokenReceipt | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const issue = useSubmitAction((signal) => checkInApi.issueMine(tenantId, event.eventId, signal));
  const qr = useQrDataUrl(receipt?.token ?? null);

  async function showCode() {
    setFailure(null);
    const outcome = await issue.run();
    if (outcome.status === 'success') setReceipt(outcome.value);
    else if (outcome.status === 'error')
      setFailure(
        communityErrorMessage(outcome.error, {
          ...PARTICIPANT_ERRORS,
          conflict: 'Sự kiện đã kết thúc hoặc đăng ký không còn đủ điều kiện điểm danh.',
        }),
      );
  }

  return (
    <section className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 className="text-body font-semibold text-fg">Điểm danh</h3>
      <ResourceView resource={attendance} errorCopy={PARTICIPANT_ERRORS}>
        {(record) =>
          record ? (
            <p className="text-body text-fg">
              Đã điểm danh lúc <When value={record.checkedInAt} /> (
              {CHECK_IN_METHOD_LABELS[record.method] ?? record.method}).
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-body text-fg-secondary">
                Đến sự kiện, mở ứng dụng BizConnect trên điện thoại và chọn “Quét QR tại sự kiện” để
                quét mã ban tổ chức hiển thị.
              </p>
              <details>
                <summary className="cursor-pointer text-body text-fg-secondary">
                  Xuất trình QR khi ban tổ chức yêu cầu
                </summary>
                {receipt ? (
                  <div className="flex flex-col items-start gap-2">
                    {qr ? (
                      <img
                        src={qr}
                        alt="Mã QR điểm danh sự kiện"
                        width={192}
                        height={192}
                        className="rounded-md border border-border"
                      />
                    ) : (
                      <p className="text-body text-fg-secondary">Đang tạo hình mã QR…</p>
                    )}
                    <p className="text-caption text-fg-muted">
                      Mã có hiệu lực đến <When value={receipt.expiresAt} />. Tạo mã mới sẽ vô hiệu
                      hóa mã cũ.
                    </p>
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" loading={issue.pending} onClick={() => void showCode()}>
                    {receipt ? 'Tạo mã mới' : 'Hiển thị mã QR điểm danh'}
                  </Button>
                  <Button variant="ghost" onClick={attendance.reload}>
                    Kiểm tra trạng thái điểm danh
                  </Button>
                </div>
                {failure ? <Alert tone="danger">{failure}</Alert> : null}
              </details>
            </div>
          )
        }
      </ResourceView>
    </section>
  );
}
