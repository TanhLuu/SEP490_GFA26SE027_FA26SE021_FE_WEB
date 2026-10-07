import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { communityAdminPaths } from '@/features/community/communityPaths';
import { MutationError, When } from '@/features/community/components/CommunityUi';
import {
  communityErrorMessage,
  type CommunityErrorCopy,
} from '@/features/community/model/communityErrors';
import { fromLocalInput, isBefore } from '@/features/community/model/dateTime';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  PageHeader,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { eventPlanningApi } from '../api/eventApi';
import { EventForm, type EventFormInitial } from '../components/EventForm';
import type { EventDto, EventPlanningRequest, EventPlanProposal } from '../model/contracts';

const PROPOSAL_ERRORS: CommunityErrorCopy = {
  unavailable:
    'Trợ lý AI tạm thời không phản hồi hoặc trả về đề xuất không hợp lệ. Không có sự kiện nào được tạo — yêu cầu của bạn vẫn được giữ, hãy thử lại.',
  forbidden: 'Bạn không có quyền lên kế hoạch sự kiện bằng AI cho hiệp hội này.',
  validation:
    'Yêu cầu chưa hợp lệ: mục tiêu tối đa 2.000 ký tự, khoảng thời gian cần đủ ngày bắt đầu và kết thúc, tối đa 10 ràng buộc.',
  conflict: 'Yêu cầu này vừa được gửi. Hãy chỉnh sửa yêu cầu rồi tạo lại đề xuất.',
};

const CONFIRM_ERRORS: CommunityErrorCopy = {
  validation:
    'Thông tin sự kiện chưa hợp lệ: kiểm tra thời gian, khoảng đăng ký, sức chứa và chương trình nằm trong thời gian sự kiện.',
  forbidden: 'Bạn không có quyền tạo sự kiện từ đề xuất AI.',
  unavailable: 'Không thể tạo sự kiện lúc này. Chưa có sự kiện nào được tạo — vui lòng thử lại.',
};

/** Event formats accepted by the AI planning contract (OFFLINE/ONLINE/HYBRID; empty = unspecified). */
const FORMAT_OPTIONS = [
  { value: 'OFFLINE', label: 'Trực tiếp' },
  { value: 'ONLINE', label: 'Trực tuyến' },
  { value: 'HYBRID', label: 'Kết hợp trực tiếp và trực tuyến' },
];
const MAX_CONSTRAINTS = 10;

interface PlanningDraft {
  goal: string;
  format: string;
  preferredStartsAt: string;
  preferredEndsAt: string;
  expectedAttendees: string;
  constraints: string;
}

type Step =
  | { kind: 'request' }
  | { kind: 'proposal'; proposal: EventPlanProposal; request: EventPlanningRequest }
  | { kind: 'confirm'; proposal: EventPlanProposal; request: EventPlanningRequest };

function validatePlanning(draft: PlanningDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.goal.trim()) errors.goal = 'Mô tả mục tiêu hoặc chủ đề của sự kiện.';
  else if (draft.goal.length > 2000) errors.goal = 'Tối đa 2.000 ký tự.';
  const start = fromLocalInput(draft.preferredStartsAt);
  const end = fromLocalInput(draft.preferredEndsAt);
  if (!!start !== !!end)
    errors.preferredEndsAt =
      'Chọn cả thời điểm bắt đầu và kết thúc mong muốn, hoặc để trống cả hai.';
  else if (start && end && !isBefore(start, end))
    errors.preferredEndsAt = 'Kết thúc phải sau bắt đầu.';
  if (draft.expectedAttendees.trim()) {
    const value = Number(draft.expectedAttendees);
    if (!Number.isInteger(value) || value <= 0) errors.expectedAttendees = 'Nhập số nguyên dương.';
  }
  const constraints = constraintLines(draft.constraints);
  if (constraints.length > MAX_CONSTRAINTS)
    errors.constraints = `Tối đa ${MAX_CONSTRAINTS} ràng buộc.`;
  else if (constraints.some((line) => line.length > 500))
    errors.constraints = 'Mỗi ràng buộc tối đa 500 ký tự.';
  return errors;
}

const constraintLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

function planningRequest(draft: PlanningDraft): EventPlanningRequest {
  return {
    goal: draft.goal.trim(),
    format: draft.format.trim() || null,
    preferredStartsAt: fromLocalInput(draft.preferredStartsAt),
    preferredEndsAt: fromLocalInput(draft.preferredEndsAt),
    expectedAttendees: draft.expectedAttendees.trim() ? Number(draft.expectedAttendees) : null,
    constraints: constraintLines(draft.constraints),
  };
}

/** Maps the reviewed proposal to editable event fields. Nothing here is persisted yet. */
function initialFromProposal(
  proposal: EventPlanProposal,
  request: EventPlanningRequest,
): EventFormInitial {
  const timed = proposal.agenda.flatMap((item) =>
    item.startsAt && item.endsAt ? [{ ...item, startsAt: item.startsAt, endsAt: item.endsAt }] : [],
  );
  const byTime = (a: string, b: string) => Date.parse(a) - Date.parse(b);
  const startsAt =
    request.preferredStartsAt ?? timed.map((item) => item.startsAt).sort(byTime)[0] ?? null;
  const endsAt =
    request.preferredEndsAt ??
    timed
      .map((item) => item.endsAt)
      .sort(byTime)
      .at(-1) ??
    null;
  return {
    title: proposal.title,
    description: proposal.description,
    visibility: 'MEMBERS_ONLY',
    paymentRequired: false,
    capacity: request.expectedAttendees ?? null,
    startsAt,
    endsAt,
    schedule: timed.map((item) => ({
      title: item.title,
      description: item.description,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
    })),
  };
}

/** `/association/community/events/plan`: AI proposal → human review → explicit DRAFT creation. */
export function EventPlanningPage() {
  const { tenantId } = useCommunityAuthority();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<PlanningDraft>({
    goal: '',
    format: '',
    preferredStartsAt: '',
    preferredEndsAt: '',
    expectedAttendees: '',
    constraints: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'request' });
  const propose = useSubmitAction((signal, request: EventPlanningRequest) =>
    eventPlanningApi.propose(tenantId, request, signal),
  );
  const set = <K extends keyof PlanningDraft>(key: K, value: PlanningDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validatePlanning(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const request = planningRequest(draft);
    const outcome = await propose.run(request);
    // The proposal is only displayed. Creating the event is a separate, explicit confirmation.
    if (outcome.status === 'success')
      setStep({ kind: 'proposal', proposal: outcome.value, request });
    else if (outcome.status === 'error')
      setFailure(communityErrorMessage(outcome.error, PROPOSAL_ERRORS));
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Lên kế hoạch sự kiện với AI"
        description="AI chỉ gợi ý. Sự kiện chỉ được tạo (ở trạng thái nháp) khi bạn xem lại và xác nhận."
        breadcrumbs={[
          { label: 'Cộng đồng', to: communityAdminPaths.home },
          { label: 'Sự kiện', to: communityAdminPaths.events },
          { label: 'Lên kế hoạch với AI' },
        ]}
      />
      <ol className="flex flex-wrap gap-2 text-caption" aria-label="Các bước">
        {(['request', 'proposal', 'confirm'] as const).map((kind, index) => (
          <li
            key={kind}
            aria-current={step.kind === kind ? 'step' : undefined}
            className={[
              'rounded-pill border px-3 py-1 font-semibold',
              step.kind === kind
                ? 'border-primary text-primary'
                : 'border-border text-fg-secondary',
            ].join(' ')}
          >
            {index + 1}.{' '}
            {kind === 'request'
              ? 'Yêu cầu'
              : kind === 'proposal'
                ? 'Xem đề xuất'
                : 'Xác nhận sự kiện nháp'}
          </li>
        ))}
      </ol>

      {step.kind === 'request' ? (
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
          <Panel title="Yêu cầu lên kế hoạch">
            <TextAreaField
              label="Mục tiêu / chủ đề"
              required
              rows={4}
              maxLength={2000}
              value={draft.goal}
              error={errors.goal}
              hint="Ví dụ: Kết nối doanh nghiệp xuất khẩu nông sản với nhà phân phối châu Âu."
              onChange={(event) => set('goal', event.target.value)}
            />
            <SelectField
              label="Hình thức"
              placeholder="Chưa xác định"
              value={draft.format}
              options={FORMAT_OPTIONS}
              onChange={(event) => set('format', event.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Thời gian mong muốn — từ"
                type="datetime-local"
                value={draft.preferredStartsAt}
                onChange={(event) => set('preferredStartsAt', event.target.value)}
              />
              <TextField
                label="Thời gian mong muốn — đến"
                type="datetime-local"
                value={draft.preferredEndsAt}
                error={errors.preferredEndsAt}
                onChange={(event) => set('preferredEndsAt', event.target.value)}
              />
            </div>
            <TextField
              label="Số người dự kiến"
              inputMode="numeric"
              value={draft.expectedAttendees}
              error={errors.expectedAttendees}
              onChange={(event) => set('expectedAttendees', event.target.value)}
            />
            <TextAreaField
              label="Ràng buộc (mỗi dòng một ý)"
              rows={4}
              value={draft.constraints}
              error={errors.constraints}
              hint="Ví dụ: Ngân sách dưới 50 triệu; Tổ chức tại TP.HCM; Không trùng cuối tuần."
              onChange={(event) => set('constraints', event.target.value)}
            />
          </Panel>
          {propose.pending ? (
            <Alert tone="info">AI đang soạn đề xuất. Việc này có thể mất một lúc…</Alert>
          ) : null}
          <MutationError message={failure} />
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              disabled={propose.pending}
              onClick={() => void navigate(communityAdminPaths.events)}
            >
              Hủy
            </Button>
            <Button type="submit" loading={propose.pending}>
              {failure ? 'Thử lại' : 'Tạo đề xuất'}
            </Button>
          </div>
        </form>
      ) : null}

      {step.kind === 'proposal' ? (
        <>
          <Alert tone="warning" title="Đây là đề xuất từ AI — chưa có gì được lưu">
            Hãy kiểm tra kỹ nội dung. Chủ đề, đối tượng, danh mục chuẩn bị và rủi ro chỉ để tham
            khảo, không được lưu cùng sự kiện.
          </Alert>
          <ProposalView proposal={step.proposal} />
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setStep({ kind: 'request' })}>
              Sửa yêu cầu và tạo lại
            </Button>
            <Button
              onClick={() =>
                setStep({ kind: 'confirm', proposal: step.proposal, request: step.request })
              }
            >
              Dùng đề xuất này
            </Button>
          </div>
        </>
      ) : null}

      {step.kind === 'confirm' && step.proposal.agenda.some((item) => !item.startsAt) ? (
        <Panel
          title="Chương trình AI gợi ý (tham khảo)"
          description="AI chỉ gợi ý thứ tự và thời lượng. Thêm vào mục Chương trình bên dưới với giờ cụ thể nếu bạn muốn dùng."
        >
          <ol className="list-decimal pl-5 text-body text-fg-secondary">
            {step.proposal.agenda.map((item, index) => (
              <li key={`${index}-${item.title}`}>
                <span className="font-medium text-fg">{item.title}</span>
                {item.description ? ` — ${item.description}` : ''}
              </li>
            ))}
          </ol>
        </Panel>
      ) : null}

      {step.kind === 'confirm' ? (
        <EventForm<EventDto>
          initial={initialFromProposal(step.proposal, step.request)}
          submitLabel="Xác nhận tạo sự kiện nháp"
          errorCopy={CONFIRM_ERRORS}
          notice={
            <Alert tone="info" title="Xác nhận sẽ tạo một sự kiện ở trạng thái NHÁP">
              Sự kiện chưa được công bố, chưa gửi lời mời và chưa tạo khoản thu nào. Bạn có thể tiếp
              tục chỉnh sửa rồi công bố khi sẵn sàng.
            </Alert>
          }
          onSubmit={(configuration, signal) =>
            eventPlanningApi.confirm(tenantId, configuration, signal)
          }
          onSuccess={(created) => void navigate(communityAdminPaths.event(created.eventId))}
          onCancel={() =>
            setStep({ kind: 'proposal', proposal: step.proposal, request: step.request })
          }
        />
      ) : null}
    </div>
  );
}

function ListSection({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-body font-semibold text-fg">{title}</h3>
      <ul className="list-disc pl-5 text-body text-fg-secondary">
        {items.map((item, index) => (
          <li key={`${index}-${item}`}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function ProposalView({ proposal }: { proposal: EventPlanProposal }) {
  return (
    <Panel title={proposal.title}>
      <p className="whitespace-pre-wrap text-body text-fg">{proposal.description}</p>
      <ListSection title="Chủ đề" items={proposal.topics} />
      <ListSection title="Đối tượng phù hợp" items={proposal.targetAudience} />
      {proposal.agenda.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-body font-semibold text-fg">Chương trình gợi ý</h3>
          <ol className="flex flex-col gap-2">
            {proposal.agenda.map((item, index) => (
              <li key={`${index}-${item.title}`} className="text-body">
                <p className="font-medium text-fg">{item.title}</p>
                {item.startsAt && item.endsAt ? (
                  <p className="text-caption text-fg-secondary">
                    <When value={item.startsAt} /> – <When value={item.endsAt} />
                  </p>
                ) : (
                  <p className="text-caption text-fg-muted">
                    Chưa có thời gian — sẽ không đưa vào chương trình.
                  </p>
                )}
                {item.description ? <p className="text-fg-secondary">{item.description}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <ListSection title="Danh mục chuẩn bị" items={proposal.checklist} />
      <ListSection title="Rủi ro cần lưu ý" items={proposal.risks} />
    </Panel>
  );
}
