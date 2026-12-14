import type { StatusLabel } from './labels';
import type {
  EventCommand,
  EventDto,
  EventStatus,
  EventVisibility,
  RegistrationStatus,
} from './eventContracts';

const EVENT_STATUS: Record<EventStatus, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  PUBLISHED: { label: 'Đã công bố', tone: 'info' },
  OPEN: { label: 'Đang nhận đăng ký', tone: 'success' },
  CLOSED: { label: 'Đã đóng đăng ký', tone: 'warning' },
  CANCELLING: { label: 'Đang hủy', tone: 'warning' },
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
    Partial<
      Pick<EventDto, 'startsAt' | 'registrationOpensAt' | 'registrationClosesAt' | 'attendedCount'>
    >,
  now: number,
): EventCommandSpec[] {
  const commands: EventCommandSpec[] = [];
  switch (event.status) {
    case 'DRAFT':
      // A draft whose start has passed needs new times first.
      if (!event.startsAt || now < Date.parse(event.startsAt))
        commands.push({ command: 'publish', label: 'Công bố' });
      break;
    case 'PUBLISHED':
      // A scheduled registration opens by itself; to open earlier, the organizer moves its opening time.
      if (
        (!event.registrationOpensAt || now >= Date.parse(event.registrationOpensAt)) &&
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
  // An event someone has checked in to has taken place: it is completed, not cancelled.
  const held =
    !!event.startsAt && now >= Date.parse(event.startsAt) && (event.attendedCount ?? 0) > 0;
  if (['DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED'].includes(event.status) && !held) {
    commands.push({ command: 'cancel', label: 'Hủy sự kiện' });
  }
  return commands;
}
