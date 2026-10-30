import type { StatusLabel } from '@/features/community/model/labels';
import type {
  EventCommand,
  EventDto,
  EventStatus,
  EventVisibility,
  RegistrationStatus,
} from './contracts';

const EVENT_STATUS: Record<EventStatus, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  PUBLISHED: { label: 'Đã công bố', tone: 'info' },
  OPEN: { label: 'Đang nhận đăng ký', tone: 'success' },
  CLOSED: { label: 'Đã đóng đăng ký', tone: 'warning' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
  COMPLETED: { label: 'Đã kết thúc', tone: 'neutral' },
};
export const eventStatus = (value: string): StatusLabel =>
  EVENT_STATUS[value as EventStatus] ?? { label: value, tone: 'neutral' };

export const EVENT_VISIBILITY_LABELS: Record<EventVisibility, string> = {
  MEMBERS_ONLY: 'Chỉ hội viên',
  PUBLIC: 'Công khai cho doanh nghiệp',
};

const REGISTRATION_STATUS: Record<RegistrationStatus, StatusLabel> = {
  CONFIRMED: { label: 'Đã xác nhận', tone: 'success' },
  PENDING_PAYMENT: { label: 'Chờ thanh toán', tone: 'warning' },
  WAITLISTED: { label: 'Danh sách chờ', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};
export const registrationStatus = (value: string): StatusLabel =>
  REGISTRATION_STATUS[value as RegistrationStatus] ?? { label: value, tone: 'neutral' };

export const CHECK_IN_METHOD_LABELS: Record<string, string> = {
  QR: 'Quét QR',
  MANUAL: 'Thủ công',
  OFFLINE: 'Đồng bộ ngoại tuyến',
};

export interface EventCommandSpec {
  command: EventCommand;
  label: string;
}

/**
 * Commands the Backend state machine (`Event.Transition`) can accept from the current state, so
 * the UI never offers an obviously illegal transition. The Backend still validates every command.
 */
export function availableEventCommands(
  event: Pick<EventDto, 'status' | 'visibility' | 'endsAt'> &
    Partial<Pick<EventDto, 'startsAt' | 'registrationClosesAt'>>,
  now: number,
): EventCommandSpec[] {
  const commands: EventCommandSpec[] = [];
  switch (event.status) {
    case 'DRAFT':
      commands.push({ command: 'publish', label: 'Công bố' });
      break;
    case 'PUBLISHED':
      if (
        (!event.startsAt || now < Date.parse(event.startsAt)) &&
        (!event.registrationClosesAt || now < Date.parse(event.registrationClosesAt))
      )
        commands.push({ command: 'open', label: 'Mở đăng ký' });
      break;
    case 'OPEN':
      commands.push({ command: 'close', label: 'Đóng đăng ký' });
      break;
    case 'CLOSED':
      if (now >= Date.parse(event.endsAt))
        commands.push({ command: 'complete', label: 'Kết thúc sự kiện' });
      break;
    default:
      break;
  }
  if (['DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED'].includes(event.status)) {
    commands.push({ command: 'cancel', label: 'Hủy sự kiện' });
  }
  return commands;
}

/** Whether the participant UI should offer "register" (Backend `EnsureRegistrationOpen`). */
export function registrationWindowOpen(
  event: Pick<
    EventDto,
    'status' | 'visibility' | 'startsAt' | 'registrationOpensAt' | 'registrationClosesAt'
  >,
  now: number,
): boolean {
  return (
    event.status === 'OPEN' &&
    now < Date.parse(event.startsAt) &&
    (!event.registrationOpensAt || now >= Date.parse(event.registrationOpensAt)) &&
    (!event.registrationClosesAt || now < Date.parse(event.registrationClosesAt))
  );
}

/** Whether the participant may cancel (Backend `EnsureCanCancelRegistration` + registration state). */
export function canCancelRegistration(
  event: Pick<EventDto, 'status' | 'startsAt'> & Partial<Pick<EventDto, 'paymentRequired'>>,
  registration: { status: RegistrationStatus },
  now: number,
): boolean {
  if (!['CONFIRMED', 'PENDING_PAYMENT', 'WAITLISTED'].includes(registration.status)) return false;
  if (
    event.status === 'COMPLETED' ||
    (event.paymentRequired && registration.status === 'CONFIRMED')
  )
    return false;
  return event.status === 'CANCELLED' || now < Date.parse(event.startsAt);
}
