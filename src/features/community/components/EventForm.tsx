import { normalizeError } from '@/core/errors';
import { useId, useState, type FormEvent } from 'react';
import { MutationError } from './CommunityUi';
import { EditorLayout } from './EditorLayout';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import { fromLocalInput, isBefore, toLocalInput } from '@/shared/utils/dateTimeInput';
import { safeExternalUrl } from '@/shared/utils/externalUrl';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Button,
  CheckboxField,
  ConfirmDialog,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import type { EventConfiguration, EventFormat, EventVisibility } from '../model/eventContracts';
import { EVENT_VISIBILITY_LABELS } from '../model/eventModel';

/** Initial values for a new event or an existing draft. */
interface EventFormInitial {
  eventFormat?: EventFormat;
  title?: string;
  description?: string | null;
  visibility?: EventVisibility;
  paymentRequired?: boolean;
  feeAmount?: number | null;
  capacity?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  venueName?: string | null;
  addressText?: string | null;
  onlineUrl?: string | null;
  schedule?: {
    title: string;
    description?: string | null;
    startsAt?: string | null;
    endsAt?: string | null;
  }[];
}

interface ScheduleDraft {
  original?: { startsAt?: string | null; endsAt?: string | null };
  key: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
}

interface EventDraft {
  eventFormat: EventFormat;
  title: string;
  description: string;
  visibility: EventVisibility;
  paymentRequired: boolean;
  feeAmount: string;
  capacity: string;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  venueName: string;
  addressText: string;
  onlineUrl: string;
  schedule: ScheduleDraft[];
}

let scheduleSequence = 0;
const scheduleKey = () => `s${(scheduleSequence += 1)}`;

function draftFrom(initial: EventFormInitial): EventDraft {
  return {
    eventFormat: initial.eventFormat ?? (initial.onlineUrl ? 'ONLINE' : 'OFFLINE'),
    title: initial.title ?? '',
    description: initial.description ?? '',
    visibility: initial.visibility ?? 'MEMBERS_ONLY',
    paymentRequired: initial.paymentRequired ?? false,
    feeAmount: initial.feeAmount == null ? '' : String(initial.feeAmount),
    capacity: initial.capacity ? String(initial.capacity) : '',
    startsAt: toLocalInput(initial.startsAt),
    endsAt: toLocalInput(initial.endsAt),
    registrationOpensAt: toLocalInput(initial.registrationOpensAt),
    registrationClosesAt: toLocalInput(initial.registrationClosesAt),
    venueName: initial.venueName ?? '',
    addressText: initial.addressText ?? '',
    onlineUrl: initial.onlineUrl ?? '',
    schedule: (initial.schedule ?? []).map((item) => ({
      key: scheduleKey(),
      original: item,
      title: item.title,
      description: item.description ?? '',
      startsAt: toLocalInput(item.startsAt),
      endsAt: toLocalInput(item.endsAt),
    })),
  };
}

type Errors = Record<string, string>;

/** Obvious input errors only; the Backend remains the authority for every business rule. */
// A datetime-local field displays minutes. Preserve seconds and fractions on untouched fields.
function instant(value: string, original?: string | null) {
  return original && value === toLocalInput(original) ? original : fromLocalInput(value);
}

function validateEventDraft(draft: EventDraft, initial: EventFormInitial): Errors {
  const errors: Errors = {};
  if (!draft.title.trim()) errors.title = 'Vui lòng nhập tên sự kiện.';
  else if (draft.title.trim().length > 250) errors.title = 'Tên sự kiện tối đa 250 ký tự.';
  if (draft.description.trim().length > 10000) errors.description = 'Mô tả tối đa 10.000 ký tự.';
  if (draft.addressText.trim().length > 500) errors.addressText = 'Địa chỉ tối đa 500 ký tự.';
  const startsAt = instant(draft.startsAt, initial.startsAt);
  const endsAt = instant(draft.endsAt, initial.endsAt);
  if (!startsAt) errors.startsAt = 'Vui lòng chọn thời điểm bắt đầu.';
  if (!endsAt) errors.endsAt = 'Vui lòng chọn thời điểm kết thúc.';
  else if (startsAt && !isBefore(startsAt, endsAt)) errors.endsAt = 'Kết thúc phải sau bắt đầu.';
  const opens = instant(draft.registrationOpensAt, initial.registrationOpensAt);
  const closes = instant(draft.registrationClosesAt, initial.registrationClosesAt);
  if (opens && closes && !isBefore(opens, closes))
    errors.registrationClosesAt = 'Hạn đóng đăng ký phải sau thời điểm mở đăng ký.';
  else if (closes && startsAt && Date.parse(closes) > Date.parse(startsAt))
    errors.registrationClosesAt = 'Đăng ký phải đóng trước hoặc đúng lúc sự kiện bắt đầu.';
  if (opens && startsAt && !isBefore(opens, startsAt))
    errors.registrationOpensAt = 'Mở đăng ký phải trước thời điểm bắt đầu.';
  if (
    draft.paymentRequired &&
    (!/^[0-9]+$/.test(draft.feeAmount.trim()) ||
      Number(draft.feeAmount) < 1000 ||
      Number(draft.feeAmount) > 50000000)
  )
    errors.feeAmount = 'Phí tham dự phải là số nguyên từ 1.000 đến 50.000.000 đồng.';
  if (!draft.capacity.trim()) errors.capacity = 'Vui lòng nhập sức chứa.';
  else if (!/^[0-9]+$/.test(draft.capacity.trim()) || Number(draft.capacity) <= 0)
    errors.capacity = 'Sức chứa phải là số nguyên dương.';
  if (draft.venueName.length > 200) errors.venueName = 'Tên địa điểm tối đa 200 ký tự.';
  if (draft.onlineUrl.trim() && !safeExternalUrl(draft.onlineUrl)?.startsWith('https://'))
    errors.onlineUrl = 'Liên kết trực tuyến phải là địa chỉ HTTPS hợp lệ.';
  draft.schedule.forEach((item, index) => {
    if (item.description.trim().length > 2000)
      errors[`schedule${index}`] = 'Mô tả hoạt động tối đa 2.000 ký tự.';
    const itemStart = instant(item.startsAt, item.original?.startsAt);
    const itemEnd = instant(item.endsAt, item.original?.endsAt);
    if (!item.title.trim()) errors[`schedule${index}`] = 'Vui lòng nhập tiêu đề hoạt động.';
    else if (!itemStart || !itemEnd)
      errors[`schedule${index}`] = 'Vui lòng chọn thời gian bắt đầu và kết thúc.';
    else if (!isBefore(itemStart, itemEnd))
      errors[`schedule${index}`] = 'Kết thúc phải sau bắt đầu.';
    else if (
      (startsAt && Date.parse(itemStart) < Date.parse(startsAt)) ||
      (endsAt && Date.parse(itemEnd) > Date.parse(endsAt))
    )
      errors[`schedule${index}`] = 'Hoạt động phải nằm trong thời gian sự kiện.';
  });
  return errors;
}

function configurationFrom(draft: EventDraft, initial: EventFormInitial): EventConfiguration {
  const optional = (value: string) => value.trim() || null;
  return {
    title: draft.title.trim(),
    description: optional(draft.description),
    visibility: draft.visibility,
    paymentRequired: draft.paymentRequired,
    feeAmount: draft.paymentRequired ? Number(draft.feeAmount) : null,
    capacity: Number(draft.capacity),
    startsAt: instant(draft.startsAt, initial.startsAt) ?? '',
    endsAt: instant(draft.endsAt, initial.endsAt) ?? '',
    registrationOpensAt: instant(draft.registrationOpensAt, initial.registrationOpensAt),
    registrationClosesAt: instant(draft.registrationClosesAt, initial.registrationClosesAt),
    eventFormat: draft.eventFormat,
    venueName: draft.eventFormat === 'OFFLINE' ? optional(draft.venueName) : null,
    addressText: draft.eventFormat === 'OFFLINE' ? optional(draft.addressText) : null,
    onlineUrl: draft.eventFormat === 'ONLINE' ? optional(draft.onlineUrl) : null,
    schedule: draft.schedule.map((item, index) => ({
      title: item.title.trim(),
      description: optional(item.description),
      startsAt: instant(item.startsAt, item.original?.startsAt) ?? '',
      endsAt: instant(item.endsAt, item.original?.endsAt) ?? '',
      sortOrder: index,
    })),
  };
}

export interface EventFormProps<T> {
  initial: EventFormInitial;
  submitLabel: string;
  errorCopy: CommunityErrorCopy;
  onSubmit: (configuration: EventConfiguration, signal: AbortSignal) => Promise<T>;
  onSuccess: (result: T) => void;
  onCancel: () => void;
  /** Published: fee and audience stay as announced. */
  lockTerms?: boolean;
  /** Started: the times can no longer change. */
  lockTimes?: boolean;
  /** Registration closed: its opening and closing times stay as they were. */
  lockRegistrationTimes?: boolean;
}

export function EventForm<T>({
  initial,
  submitLabel,
  errorCopy,
  onSubmit,
  onSuccess,
  onCancel,
  lockTerms = false,
  lockTimes = false,
  lockRegistrationTimes = false,
}: EventFormProps<T>) {
  const formId = useId();
  const [draft, setDraft] = useState<EventDraft>(() => draftFrom(initial));
  const [nextFormat, setNextFormat] = useState<EventFormat | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const save = useSubmitAction((signal, configuration: EventConfiguration) =>
    onSubmit(configuration, signal),
  );
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const setItem = (key: string, patch: Partial<ScheduleDraft>) =>
    set(
      'schedule',
      draft.schedule.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );

  function switchFormat(eventFormat: EventFormat) {
    setDraft((current) => ({
      ...current,
      eventFormat,
      venueName: '',
      addressText: '',
      onlineUrl: '',
    }));
    setNextFormat(null);
    setErrors({});
    setFailure(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // ConfirmDialog submits its own form in a React portal.
    if (event.target !== event.currentTarget) return;
    const found = validateEventDraft(draft, initial);
    if (lockTerms) {
      if (draft.eventFormat === 'ONLINE' && !draft.onlineUrl.trim())
        found.onlineUrl = 'Vui lòng nhập liên kết tham gia.';
      if (draft.eventFormat === 'OFFLINE') {
        if (!draft.venueName.trim()) found.venueName = 'Vui lòng nhập tên địa điểm.';
        if (!draft.addressText.trim()) found.addressText = 'Vui lòng nhập địa chỉ.';
      }
    }
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      setFailure('Vui lòng sửa các trường được đánh dấu.');
      return;
    }
    const outcome = await save.run(configurationFrom(draft, initial));
    if (outcome.status === 'success') onSuccess(outcome.value);
    else if (outcome.status === 'error') {
      const message = communityErrorMessage(outcome.error, errorCopy);
      setFailure(message);
      const field = normalizeError(outcome.error).field;
      if (field) setErrors((current) => ({ ...current, [field]: message }));
    }
  }

  const visibilityOptions = (['MEMBERS_ONLY', 'PUBLIC'] as EventVisibility[]).map((value) => ({
    value,
    label: EVENT_VISIBILITY_LABELS[value],
  }));

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <EditorLayout
        actions={
          <>
            <Button variant="outline" disabled={save.pending} onClick={onCancel}>
              Hủy
            </Button>
            <Button type="submit" form={formId} loading={save.pending}>
              {submitLabel}
            </Button>
          </>
        }
        notes={failure ? <MutationError message={failure} /> : null}
        main={
          <>
            <Panel title="Thông tin sự kiện">
              <TextField
                label="Tên sự kiện"
                required
                maxLength={250}
                value={draft.title}
                error={errors.title}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Mô tả"
                maxLength={10000}
                error={errors.description}
                rows={5}
                value={draft.description}
                onChange={(event) => set('description', event.target.value)}
              />
            </Panel>
            <Panel title="Hình thức tổ chức">
              <fieldset className="flex flex-wrap gap-5" disabled={lockTerms || save.pending}>
                <legend className="sr-only">Hình thức tổ chức</legend>
                {(['OFFLINE', 'ONLINE'] as const).map((format) => (
                  <label key={format} className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="eventFormat"
                      value={format}
                      checked={draft.eventFormat === format}
                      onChange={() => {
                        if (
                          draft.venueName.trim() ||
                          draft.addressText.trim() ||
                          draft.onlineUrl.trim()
                        )
                          setNextFormat(format);
                        else switchFormat(format);
                      }}
                    />
                    {format === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'}
                  </label>
                ))}
              </fieldset>
              {draft.eventFormat === 'OFFLINE' ? (
                <>
                  <TextField
                    label="Tên địa điểm"
                    required={lockTerms}
                    disabled={lockTimes}
                    maxLength={200}
                    value={draft.venueName}
                    error={errors.venueName}
                    onChange={(event) => set('venueName', event.target.value)}
                  />
                  <TextAreaField
                    label="Địa chỉ"
                    required={lockTerms}
                    disabled={lockTimes}
                    maxLength={500}
                    rows={2}
                    value={draft.addressText}
                    error={errors.addressText}
                    onChange={(event) => set('addressText', event.target.value)}
                  />
                </>
              ) : (
                <TextField
                  label="Liên kết trực tuyến"
                  required={lockTerms}
                  type="url"
                  maxLength={1000}
                  placeholder="https://"
                  value={draft.onlineUrl}
                  error={errors.onlineUrl}
                  onChange={(event) => set('onlineUrl', event.target.value)}
                  hint="Chỉ người đăng ký đã được xác nhận mới xem được liên kết. Kiểm tra sức chứa của phòng họp trước khi mở đăng ký."
                />
              )}
              {!lockTerms && (
                <p className="text-sm text-fg-secondary">
                  {draft.eventFormat === 'ONLINE'
                    ? 'Cần liên kết HTTPS trước khi công bố.'
                    : 'Cần tên địa điểm và địa chỉ trước khi công bố.'}{' '}
                  Sau khi công bố, bạn không thể đổi hình thức tổ chức.
                </p>
              )}
              <ConfirmDialog
                open={nextFormat !== null}
                title="Đổi hình thức tổ chức?"
                description={
                  nextFormat === 'ONLINE'
                    ? 'Tên địa điểm và địa chỉ đã nhập sẽ bị xóa.'
                    : 'Liên kết trực tuyến đã nhập sẽ bị xóa.'
                }
                confirmLabel="Đổi hình thức"
                onCancel={() => setNextFormat(null)}
                onConfirm={() => nextFormat && switchFormat(nextFormat)}
              />
            </Panel>

            <Panel
              title={`Chương trình (${draft.schedule.length})`}
              actions={
                <Button
                  variant="outline"
                  disabled={draft.schedule.length >= 200}
                  onClick={() =>
                    set('schedule', [
                      ...draft.schedule,
                      {
                        key: scheduleKey(),
                        title: '',
                        description: '',
                        startsAt: draft.startsAt,
                        endsAt: draft.endsAt,
                      },
                    ])
                  }
                >
                  Thêm hoạt động
                </Button>
              }
            >
              {draft.schedule.length === 0 ? (
                <p className="text-body text-fg-muted">Chưa có hoạt động trong chương trình.</p>
              ) : (
                <ol className="flex flex-col gap-4">
                  {draft.schedule.map((item, index) => (
                    <li
                      key={item.key}
                      className="flex flex-col gap-3 rounded-md border border-border p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-body font-semibold">Hoạt động {index + 1}</h3>
                        <Button
                          variant="ghost"
                          aria-label={`Xóa hoạt động ${index + 1}`}
                          onClick={() =>
                            set(
                              'schedule',
                              draft.schedule.filter((other) => other.key !== item.key),
                            )
                          }
                        >
                          Xóa
                        </Button>
                      </div>
                      <TextField
                        label={`Tiêu đề hoạt động ${index + 1}`}
                        required
                        maxLength={250}
                        value={item.title}
                        error={errors[`schedule${index}`]}
                        onChange={(event) => setItem(item.key, { title: event.target.value })}
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <TextField
                          label={`Bắt đầu hoạt động ${index + 1}`}
                          type="datetime-local"
                          value={item.startsAt}
                          onChange={(event) => setItem(item.key, { startsAt: event.target.value })}
                        />
                        <TextField
                          label={`Kết thúc hoạt động ${index + 1}`}
                          type="datetime-local"
                          value={item.endsAt}
                          onChange={(event) => setItem(item.key, { endsAt: event.target.value })}
                        />
                      </div>
                      <TextAreaField
                        label={`Mô tả hoạt động ${index + 1}`}
                        rows={2}
                        value={item.description}
                        onChange={(event) => setItem(item.key, { description: event.target.value })}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Thời gian" description="Giờ hiển thị và nhập theo giờ Việt Nam (UTC+7).">
              <div className="flex flex-col gap-4">
                <TextField
                  label="Bắt đầu"
                  type="datetime-local"
                  required
                  disabled={lockTimes}
                  value={draft.startsAt}
                  error={errors.startsAt}
                  onChange={(event) => set('startsAt', event.target.value)}
                />
                <TextField
                  label="Kết thúc"
                  type="datetime-local"
                  required
                  disabled={lockTimes}
                  value={draft.endsAt}
                  error={errors.endsAt}
                  onChange={(event) => set('endsAt', event.target.value)}
                />
                <TextField
                  label="Mở đăng ký (tùy chọn)"
                  hint={
                    lockTerms
                      ? initial.registrationOpensAt
                        ? 'Xóa giờ đã hẹn để mở đăng ký ngay nếu vẫn còn hạn.'
                        : undefined
                      : 'Để trống = mở ngay khi công bố.'
                  }
                  type="datetime-local"
                  disabled={lockTimes || lockRegistrationTimes}
                  value={draft.registrationOpensAt}
                  error={errors.registrationOpensAt}
                  onChange={(event) => set('registrationOpensAt', event.target.value)}
                />
                <TextField
                  label="Đóng đăng ký (tùy chọn)"
                  type="datetime-local"
                  disabled={lockTimes || lockRegistrationTimes}
                  value={draft.registrationClosesAt}
                  error={errors.registrationClosesAt}
                  onChange={(event) => set('registrationClosesAt', event.target.value)}
                />
              </div>
            </Panel>

            <Panel title="Tham gia">
              <div className="flex flex-col gap-4">
                <SelectField
                  label="Đối tượng hiển thị"
                  disabled={lockTerms}
                  value={draft.visibility}
                  options={visibilityOptions}
                  hint={
                    draft.visibility === 'PUBLIC'
                      ? 'Ai cũng xem được trên trang giới thiệu của hiệp hội, nhưng chỉ hội viên đang hoạt động mới đăng ký được.'
                      : `Chỉ hội viên thấy và đăng ký. Chọn “${EVENT_VISIBILITY_LABELS.PUBLIC}” để hiện thêm trên trang giới thiệu của hiệp hội.`
                  }
                  onChange={(event) => set('visibility', event.target.value as EventVisibility)}
                />
                <TextField
                  label="Sức chứa (người)"
                  required
                  inputMode="numeric"
                  value={draft.capacity}
                  error={errors.capacity}
                  hint="Mỗi tài khoản đăng ký một người, một chỗ. Đủ chỗ sẽ vào danh sách chờ theo thứ tự đăng ký."
                  onChange={(event) => set('capacity', event.target.value)}
                />
              </div>
              <CheckboxField
                label="Sự kiện có thu phí"
                disabled={lockTerms}
                checked={draft.paymentRequired}
                description="Đăng ký sẽ ở trạng thái “Chờ thanh toán” cho đến khi hệ thống thanh toán xác nhận. Phí tham dự được lưu cùng sự kiện."
                onChange={(checked) => set('paymentRequired', checked)}
              />
              {draft.paymentRequired ? (
                <TextField
                  label="Phí tham dự (VND)"
                  required
                  disabled={lockTerms}
                  inputMode="numeric"
                  value={draft.feeAmount}
                  error={errors.feeAmount}
                  hint="Từ 1.000 đến 50.000.000 đồng, không nhập dấu phân cách."
                  onChange={(event) => set('feeAmount', event.target.value)}
                />
              ) : null}
            </Panel>
          </>
        }
      />
    </form>
  );
}
