import { useCallback, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '@/features/community';
import { fromLocalInput, toLocalInput } from '@/shared/utils/dateTimeInput';
import { safeExternalUrl } from '@/shared/utils/externalUrl';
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
  TextField,
  Timeline,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { MEETING_STATUSES, type MeetingDetailView, type MeetingView } from '../../model/contracts';
import { b2bErrorMessage, isVersionConflict, meetingStatus } from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';

const RESPONSE_LABELS: Record<string, string> = {
  PENDING: 'Chờ phản hồi',
  ACCEPTED: 'Đồng ý',
  DECLINED: 'Từ chối',
};

const HISTORY_LABELS: Record<string, string> = {
  CREATED: 'Tạo lịch hẹn',
  RESCHEDULED: 'Đổi thời gian',
  CONFIRMED: 'Đã xác nhận',
  CANCELLED: 'Đã hủy',
  COMPLETED: 'Đã diễn ra',
  DECLINED: 'Đối tác từ chối',
  EXPIRED: 'Tự hủy do quá giờ chưa xác nhận',
};

/** `/business/networking/meetings`. */
export function MeetingListPage() {
  const { companyId } = useOwnerScope();
  const [query, setQuery] = useState({ status: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.meetings(
        companyId,
        { page: query.page, pageSize: 20, status: query.status },
        signal,
      ),
    [companyId, query],
  );
  const meetings = useAsyncResource(loader);
  return (
    <div className="biz-trade-page biz-trade-meetings flex flex-col gap-6">
      <BusinessWorkspaceHero icon="events" label="Lịch hẹn doanh nghiệp">
        <PageHeader
          title="Lịch hẹn giao thương"
          description="Đề xuất lịch hẹn từ trang kết nối với doanh nghiệp đối tác."
          breadcrumbs={[{ label: 'Giao thương', to: networkingPaths.home }, { label: 'Lịch hẹn' }]}
        />
      </BusinessWorkspaceHero>
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Trạng thái"
            value={query.status}
            placeholder="Tất cả trạng thái"
            options={MEETING_STATUSES.map((value) => ({
              value,
              label: meetingStatus(value).label,
            }))}
            onChange={(event) => setQuery({ status: event.target.value, page: 1 })}
          />
        </div>
        <ResourceView resource={meetings} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={meetings.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{ icon: 'events', title: 'Chưa có lịch hẹn' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((meeting) => (
                    <li
                      key={meeting.meetingId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{meeting.title}</p>
                        <p className="text-caption text-fg-secondary">
                          {meeting.meetingType === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'} ·{' '}
                          <When value={meeting.startsAt} /> – <When value={meeting.endsAt} />
                        </p>
                      </div>
                      <StatusBadge {...meetingStatus(meeting.status)} />
                      <Link
                        className={buttonClassName('outline')}
                        to={networkingPaths.meeting(meeting.meetingId)}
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

function meetingActions(
  companyId: string,
  accountId: string | undefined,
  detail: MeetingDetailView,
  now: number,
): LifecycleAction[] {
  const { meeting, participants } = detail;
  const actions: LifecycleAction[] = [];
  const mine = participants.find(
    (item) => !!accountId && item.accountId.toLowerCase() === accountId.toLowerCase(),
  );
  const active = meeting.status === 'PROPOSED' || meeting.status === 'CONFIRMED';
  if (active && Date.parse(meeting.startsAt) > now && mine?.responseStatus === 'PENDING') {
    actions.push({
      key: 'accept',
      label: 'Đồng ý tham gia',
      variant: 'primary',
      run: (signal) => b2bOwnerApi.respondMeeting(companyId, meeting.meetingId, true, signal),
    });
    actions.push({
      key: 'decline',
      label: 'Từ chối',
      run: (signal) => b2bOwnerApi.respondMeeting(companyId, meeting.meetingId, false, signal),
    });
  }
  if (meeting.status === 'CONFIRMED' && Date.parse(meeting.startsAt) <= now) {
    actions.push({
      key: 'complete',
      label: 'Đánh dấu đã diễn ra',
      run: (signal) =>
        b2bOwnerApi.endMeeting(companyId, meeting.meetingId, 'complete', meeting.version, signal),
    });
  }
  if (active) {
    actions.push({
      key: 'cancel',
      label: 'Hủy lịch hẹn',
      variant: 'danger',
      confirm: {
        title: 'Hủy lịch hẹn?',
        description: 'Lịch hẹn đã hủy không thể khôi phục.',
        confirmLabel: 'Hủy lịch hẹn',
        danger: true,
      },
      run: (signal) =>
        b2bOwnerApi.endMeeting(companyId, meeting.meetingId, 'cancel', meeting.version, signal),
    });
  }
  return actions;
}

/** `/business/networking/meetings/:meetingId`. */
export function MeetingDetailPage() {
  const { meetingId = '' } = useParams();
  const { companyId } = useOwnerScope();
  const { account } = useAuth();
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [detail, history] = await Promise.all([
        b2bOwnerApi.meeting(companyId, meetingId, signal),
        b2bOwnerApi.meetingHistory(companyId, meetingId, signal),
      ]);
      return { ...detail, history: history.items, loadedAt: Date.now() };
    },
    [companyId, meetingId],
  );
  const resource = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <ResourceView resource={resource} describe={describeB2B}>
        {(data) => {
          const { meeting } = data;
          const meetingLink = safeExternalUrl(meeting.meetingUrl);
          const isParticipant =
            !!account &&
            data.participants.some(
              (participant) =>
                participant.accountId.toLowerCase() === account.id.toLowerCase() &&
                participant.companyId.toLowerCase() === companyId.toLowerCase(),
            );
          return (
            <>
              <PageHeader
                title={meeting.title}
                meta={<StatusBadge {...meetingStatus(meeting.status)} />}
                breadcrumbs={[
                  { label: 'Giao thương', to: networkingPaths.home },
                  { label: 'Lịch hẹn', to: networkingPaths.meetings },
                  { label: meeting.title },
                ]}
                actions={
                  <Link
                    className={buttonClassName('outline')}
                    to={networkingPaths.connection(meeting.connectionId)}
                  >
                    Về kết nối
                  </Link>
                }
              />
              <Panel>
                <DetailList
                  items={[
                    {
                      label: 'Hình thức',
                      value: meeting.meetingType === 'ONLINE' ? 'Trực tuyến' : 'Gặp trực tiếp',
                    },
                    {
                      label: meeting.meetingType === 'ONLINE' ? 'Đường dẫn' : 'Địa điểm',
                      value:
                        meeting.meetingType === 'ONLINE' && meetingLink ? (
                          <a
                            className="text-primary underline"
                            href={meetingLink}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {meeting.meetingUrl}
                          </a>
                        ) : meeting.meetingType === 'ONLINE' ? (
                          meeting.meetingUrl
                        ) : (
                          meeting.locationText
                        ),
                    },
                    { label: 'Bắt đầu', value: <When value={meeting.startsAt} /> },
                    { label: 'Kết thúc', value: <When value={meeting.endsAt} /> },
                    { label: 'Nội dung', wide: true, value: meeting.description },
                  ]}
                />
              </Panel>
              <Panel title="Người tham gia">
                <ul className="flex flex-col gap-2">
                  {data.participants.map((item) => (
                    <li
                      key={item.meetingParticipantId}
                      className="flex flex-wrap items-center justify-between gap-2 text-body"
                    >
                      <span>
                        {item.companyId.toLowerCase() === companyId.toLowerCase()
                          ? 'Doanh nghiệp của bạn'
                          : item.companyName || 'Đối tác'}{' '}
                        ·
                        {account && item.accountId.toLowerCase() === account.id.toLowerCase()
                          ? ' Bạn'
                          : ` ${item.accountName || 'Người đại diện chưa có tên'}`}
                      </span>
                      <StatusBadge
                        label={RESPONSE_LABELS[item.responseStatus] ?? item.responseStatus}
                        tone={
                          item.responseStatus === 'ACCEPTED'
                            ? 'success'
                            : item.responseStatus === 'DECLINED'
                              ? 'danger'
                              : 'info'
                        }
                      />
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="Thao tác">
                <LifecycleActions
                  actions={meetingActions(companyId, account?.id, data, data.loadedAt)}
                  describe={(error) => {
                    if (isVersionConflict(error)) resource.reload();
                    return b2bErrorMessage(error);
                  }}
                  onDone={() => resource.reload()}
                />
                {meeting.status === 'CONFIRMED' && Date.parse(meeting.startsAt) > data.loadedAt ? (
                  <p className="mt-2 text-caption text-fg-secondary">
                    Có thể đánh dấu đã diễn ra sau giờ bắt đầu.
                  </p>
                ) : null}
              </Panel>
              {isParticipant &&
              (meeting.status === 'PROPOSED' || meeting.status === 'CONFIRMED') ? (
                <Panel
                  title="Đổi thời gian"
                  description="Cả hai bên đều có thể đổi thời gian. Bên đổi đồng ý với giờ mới; bên còn lại cần xác nhận lại."
                >
                  <Reschedule key={meeting.version} meeting={meeting} onDone={resource.reload} />
                </Panel>
              ) : null}
              <Panel title="Lịch sử">
                {data.history.length === 0 ? (
                  <p className="text-body text-fg-secondary">Chưa có lịch sử.</p>
                ) : (
                  <Timeline
                    label="Lịch sử lịch hẹn"
                    entries={data.history.map((entry) => ({
                      id: entry.meetingHistoryId,
                      title: HISTORY_LABELS[entry.eventType] ?? entry.eventType,
                      meta: <When value={entry.occurredAt} />,
                    }))}
                  />
                )}
              </Panel>
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

function Reschedule({ meeting, onDone }: { meeting: MeetingView; onDone: () => void }) {
  const { companyId } = useOwnerScope();
  const [draft, setDraft] = useState({
    startsAt: toLocalInput(meeting.startsAt),
    endsAt: toLocalInput(meeting.endsAt),
  });
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal, startsAt: string, endsAt: string) =>
    b2bOwnerApi.rescheduleMeeting(
      companyId,
      meeting.meetingId,
      { expectedVersion: meeting.version, startsAt, endsAt },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const start = fromLocalInput(draft.startsAt);
    const end = fromLocalInput(draft.endsAt);
    if (!start || !end || Date.parse(start) >= Date.parse(end) || Date.parse(start) <= Date.now())
      return setError('Thời gian không hợp lệ: bắt đầu ở tương lai và trước thời điểm kết thúc.');
    const outcome = await save.run(start, end);
    if (outcome.status === 'success') onDone();
    else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
      if (isVersionConflict(outcome.error)) onDone();
    }
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Bắt đầu"
          type="datetime-local"
          value={draft.startsAt}
          onChange={(event) => setDraft({ ...draft, startsAt: event.target.value })}
        />
        <TextField
          label="Kết thúc"
          type="datetime-local"
          value={draft.endsAt}
          onChange={(event) => setDraft({ ...draft, endsAt: event.target.value })}
        />
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" variant="outline" loading={save.pending}>
          Đổi thời gian
        </Button>
      </div>
    </form>
  );
}
