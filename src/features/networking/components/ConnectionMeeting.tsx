import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ResourceView } from '@/features/community';
import { fromLocalInput } from '@/shared/utils/dateTimeInput';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../api/b2bApi';
import { describeB2B, useOwnerScope } from '../model/ownerScope';
import {
  type ConnectionParticipant,
  type ConnectionView,
  type MeetingType,
} from '../model/contracts';
import { b2bErrorMessage, counterpartOf } from '../model/b2bModel';
import { networkingPaths } from '../networkingPaths';

/** The Backend discloses only verified representatives of this connected counterpart. */
export function MeetingTab({ connection }: { connection: ConnectionView }) {
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) =>
      connection.status === 'CONNECTED'
        ? b2bOwnerApi.connectionParticipants(companyId, connection.connectionId, signal)
        : Promise.resolve<ConnectionParticipant[]>([]),
    [companyId, connection.connectionId, connection.status],
  );
  const people = useAsyncResource(loader);
  return (
    <ResourceView resource={people} describe={describeB2B}>
      {(candidates) => (
        <CreateMeetingPanel
          key={connection.version}
          connection={connection}
          candidates={candidates}
        />
      )}
    </ResourceView>
  );
}

export function CreateMeetingPanel({
  connection,
  candidates,
}: {
  connection: ConnectionView;
  candidates: readonly ConnectionParticipant[];
}) {
  const { companyId } = useOwnerScope();
  const navigate = useNavigate();
  const counterpart = counterpartOf(connection, companyId);
  const [draft, setDraft] = useState({
    title: '',
    description: '',
    meetingType: 'ONLINE' as MeetingType,
    meetingUrl: '',
    locationText: '',
    startsAt: '',
    endsAt: '',
  });
  const [invited, setInvited] = useState<string[]>(candidates.map((item) => item.accountId));
  const [error, setError] = useState<string | null>(null);
  const { tenantId, tenantName } = useOwnerScope();
  const create = useSubmitAction((signal) =>
    b2bOwnerApi.createMeeting(
      companyId,
      connection.connectionId,
      {
        tenantId,
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        meetingType: draft.meetingType,
        meetingUrl: draft.meetingType === 'ONLINE' ? draft.meetingUrl.trim() : null,
        locationText: draft.meetingType === 'OFFLINE' ? draft.locationText.trim() : null,
        startsAt: fromLocalInput(draft.startsAt) ?? '',
        endsAt: fromLocalInput(draft.endsAt) ?? '',
        invitedParticipants: invited.map((accountId) => ({ companyId: counterpart, accountId })),
      },
      signal,
    ),
  );

  if (connection.status !== 'CONNECTED') {
    return (
      <Panel title="Lịch hẹn">
        <p className="text-body text-fg-secondary">
          Chỉ đặt lịch hẹn khi hai doanh nghiệp đang kết nối.
        </p>
        <Link className="text-primary underline" to={networkingPaths.meetings}>
          Xem tất cả lịch hẹn
        </Link>
      </Panel>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const start = fromLocalInput(draft.startsAt);
    const end = fromLocalInput(draft.endsAt);
    if (!draft.title.trim()) return setError('Nhập tiêu đề lịch hẹn.');
    if (!start || !end || Date.parse(start) >= Date.parse(end) || Date.parse(start) <= Date.now())
      return setError('Thời gian không hợp lệ: bắt đầu ở tương lai và trước thời điểm kết thúc.');
    if (draft.meetingType === 'ONLINE' && !/^https?:\/\/\S+$/i.test(draft.meetingUrl.trim()))
      return setError('Nhập đường dẫn họp trực tuyến (http/https).');
    if (draft.meetingType === 'OFFLINE' && !draft.locationText.trim())
      return setError('Nhập địa điểm gặp.');
    if (invited.length === 0) return setError('Chọn ít nhất một người đại diện của đối tác.');
    const outcome = await create.run();
    if (outcome.status === 'success')
      void navigate(networkingPaths.meeting(outcome.value.meetingId));
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }

  return (
    <Panel
      title="Đề xuất lịch hẹn"
      description="Bạn được tự động thêm vào lịch hẹn. Lịch hẹn được xác nhận khi đại diện cả hai doanh nghiệp đồng ý."
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Tiêu đề"
          required
          maxLength={250}
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
        <p className="text-caption text-fg-muted">Hạn mức lịch hẹn được tính trong {tenantName}.</p>
        <TextAreaField
          label="Nội dung (không bắt buộc)"
          rows={3}
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Hình thức"
            value={draft.meetingType}
            options={[
              { value: 'ONLINE', label: 'Trực tuyến' },
              { value: 'OFFLINE', label: 'Gặp trực tiếp' },
            ]}
            onChange={(event) =>
              setDraft({ ...draft, meetingType: event.target.value as MeetingType })
            }
          />
          {draft.meetingType === 'ONLINE' ? (
            <TextField
              label="Đường dẫn họp"
              type="url"
              value={draft.meetingUrl}
              onChange={(event) => setDraft({ ...draft, meetingUrl: event.target.value })}
            />
          ) : (
            <TextField
              label="Địa điểm"
              value={draft.locationText}
              maxLength={2000}
              onChange={(event) => setDraft({ ...draft, locationText: event.target.value })}
            />
          )}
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
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-body font-semibold text-fg">Mời đại diện đối tác</legend>
          {candidates.length === 0 ? (
            <Alert tone="info" title="Chưa xác định được người đại diện của đối tác">
              Chưa có người đại diện đủ điều kiện của đối tác. Hãy thử tải lại sau.
            </Alert>
          ) : (
            candidates.map(({ accountId, displayName }) => (
              <CheckboxField
                key={accountId}
                label={displayName}
                description="Người đại diện đã được hệ thống xác thực của đối tác."
                checked={invited.includes(accountId)}
                onChange={(checked) =>
                  setInvited((current) =>
                    checked
                      ? [...current, accountId]
                      : current.filter((item) => item !== accountId),
                  )
                }
              />
            ))
          )}
        </fieldset>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div>
          <Button type="submit" loading={create.pending} disabled={candidates.length === 0}>
            Gửi đề xuất lịch hẹn
          </Button>
        </div>
      </form>
    </Panel>
  );
}
