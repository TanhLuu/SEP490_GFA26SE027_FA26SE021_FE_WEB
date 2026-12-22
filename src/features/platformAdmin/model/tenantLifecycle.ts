import type { To } from 'react-router';
import type { ButtonVariant } from '@/shared/ui';
import type { TenantDetail, TenantLifecycleAction, TenantLifecycleView } from '@/features/platform';

interface LifecycleCopy {
  label: string;
  title: string;
  description: string;
  confirm: ButtonVariant;
  success: string;
}

/** What each step does, in the words the Super Admin confirms. */
export const LIFECYCLE_COPY: Record<TenantLifecycleAction, LifecycleCopy> = {
  'cancel-setup': {
    label: 'Hủy khởi tạo',
    title: 'Hủy khởi tạo hiệp hội?',
    description:
      'Yêu cầu mua gói chưa thanh toán được hủy trước. Email quản trị và mã số thuế được trả lại để đăng ký mới, tài khoản cũ bị khóa. Hiệp hội đã hủy khởi tạo không mở lại được.',
    confirm: 'danger',
    success: 'Đã hủy khởi tạo hiệp hội.',
  },
  suspend: {
    label: 'Tạm đình chỉ',
    title: 'Tạm đình chỉ hiệp hội?',
    description:
      'Quản trị hiệp hội chỉ còn xem dữ liệu, nộp hồ sơ pháp lý, gia hạn gói, hủy sự kiện, ghi nhận hoàn phí và điểm danh thủ công. Biểu quyết đang mở bị hủy và không có kết quả. Thời hạn các gói vẫn tính.',
    confirm: 'warning',
    success: 'Đã tạm đình chỉ hiệp hội.',
  },
  hold: {
    label: 'Giữ đình chỉ',
    title: 'Giữ đình chỉ hiệp hội?',
    description:
      'Hiệp hội đang bị đình chỉ do hồ sơ pháp lý và sẽ tự hoạt động lại khi hồ sơ được duyệt. Giữ đình chỉ để hiệp hội vẫn dừng sau khi hồ sơ được duyệt, cho đến khi bạn bấm Khôi phục hoạt động.',
    confirm: 'warning',
    success: 'Đã giữ đình chỉ. Hiệp hội chỉ hoạt động lại khi bạn bấm Khôi phục hoạt động.',
  },
  restore: {
    label: 'Khôi phục hoạt động',
    title: 'Khôi phục hoạt động hiệp hội?',
    description:
      'Hiệp hội hoạt động trở lại. Tính năng của gói chỉ dùng được khi gói nền tảng còn hiệu lực; hồ sơ pháp lý quá hạn có thêm 14 ngày.',
    confirm: 'primary',
    success: 'Đã khôi phục hoạt động hiệp hội.',
  },
  'resend-access': {
    label: 'Gửi lại quyền quản trị',
    title: 'Gửi lại quyền quản trị?',
    description:
      'Gửi lại quyền cho tài khoản quản trị hiệp hội. Quyền thường có hiệu lực sau ít giây.',
    confirm: 'primary',
    success: 'Đã gửi lại quyền quản trị. Tải lại sau ít giây để kiểm tra.',
  },
  close: {
    label: 'Đóng hiệp hội',
    title: 'Đóng hiệp hội?',
    description:
      'Quản trị hiệp hội mất quyền truy cập, hiệp hội và hội viên được thông báo. Dữ liệu được giữ lại và bạn có thể mở lại sau.',
    confirm: 'danger',
    success: 'Đã đóng hiệp hội.',
  },
  reactivate: {
    label: 'Mở lại hiệp hội',
    title: 'Mở lại hiệp hội?',
    description:
      'Hiệp hội chuyển sang tạm đình chỉ và quản trị hiệp hội được cấp lại quyền. Bấm Khôi phục hoạt động khi đã sẵn sàng.',
    confirm: 'primary',
    success: 'Đã mở lại hiệp hội ở trạng thái tạm đình chỉ.',
  },
};

/** The administrator lost the grant although the association is open: it has to be sent again. */
const missingAccess = (lifecycle: TenantLifecycleView | null) =>
  !!lifecycle?.administrator && !lifecycle.administrator.granted;

/** One visible next step and the rarer or riskier ones; the service checks every one again. */
export function lifecycleActions(
  tenant: Pick<TenantDetail, 'status' | 'activatedAt'>,
  lifecycle: TenantLifecycleView | null,
): { primary: TenantLifecycleAction | null; menu: TenantLifecycleAction[] } {
  const resend: TenantLifecycleAction[] = missingAccess(lifecycle) ? ['resend-access'] : [];
  switch (tenant.status) {
    case 'PENDING':
      return { primary: null, menu: ['cancel-setup'] };
    case 'ACTIVE':
      return { primary: null, menu: [...resend, 'suspend'] };
    case 'SUSPENDED':
      return {
        primary: 'restore',
        menu: [...resend, ...(lifecycle?.suspendedByDossier ? (['hold'] as const) : []), 'close'],
      };
    case 'CLOSING':
      return { primary: null, menu: ['close'] };
    case 'CLOSED':
      return { primary: tenant.activatedAt ? 'reactivate' : null, menu: [] };
    default:
      return { primary: null, menu: [] };
  }
}

/** Warnings that matter to a step: the votes and events for suspending, everything for closing. */
export function warningsFor(action: TenantLifecycleAction, lifecycle: TenantLifecycleView | null) {
  const warnings = lifecycle?.warnings ?? [];
  if (action === 'close') return warnings;
  if (action === 'suspend') return warnings.filter((item) => item.code !== 'OPEN_DOSSIER');
  return [];
}

/** Panels of the lifecycle tab a blocker links to. */
export const LIFECYCLE_SECTIONS = {
  events: 'lifecycle-events',
  packageMoney: 'lifecycle-package-money',
  lateMoney: 'lifecycle-late-money',
} as const;

/** Where the Super Admin settles a blocker; null when only time or the association itself can. */
export function blockerLink(
  code: string,
  tenant: Pick<TenantDetail, 'status'>,
): { to: To; label: string } | null {
  const section = (id: string) => ({ search: '?tab=lifecycle', hash: `#${id}` });
  switch (code) {
    case 'AWAITING_OUTCOME_EVENTS':
    case 'UNSETTLED_PAID_EVENTS':
    case 'UNRECORDED_REFUNDS':
      // The platform acts for the association only while it is suspended.
      return tenant.status === 'SUSPENDED'
        ? { to: section(LIFECYCLE_SECTIONS.events), label: 'Xem sự kiện' }
        : null;
    case 'UNAPPLIED_SUBSCRIPTION_PAYMENTS':
      return { to: section(LIFECYCLE_SECTIONS.packageMoney), label: 'Đối soát' };
    case 'UNRECONCILED_PAYMENTS':
      return { to: section(LIFECYCLE_SECTIONS.lateMoney), label: 'Đối soát' };
    case 'UNPAID_SUBSCRIPTION':
      return { to: { search: '?tab=billing' }, label: 'Xem gói' };
    default:
      return null;
  }
}

/** Who suspended the association and why, from its newest suspension record. */
export function suspensionCause(
  tenant: Pick<TenantDetail, 'statusHistory'>,
  suspendedByDossier: boolean,
): { source: string; reason: string | null } {
  const last = [...tenant.statusHistory]
    .sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt))
    .find((item) => item.toStatus === 'SUSPENDED');
  const source = suspendedByDossier
    ? 'Do hồ sơ pháp lý, tự hoạt động lại khi hồ sơ được duyệt'
    : last?.fromStatus === 'CLOSED'
      ? 'Vừa mở lại sau khi đóng, cần bấm Khôi phục hoạt động'
      : 'Do quản trị nền tảng, cần bấm Khôi phục hoạt động';
  return { source, reason: last?.reason ?? null };
}

/** One line: the services refuse line breaks in a reason. */
export const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();

const SERVICE_NAMES: Record<string, string> = {
  IAM: 'tài khoản',
  COMMUNITY: 'sự kiện và biểu quyết',
  BILLING: 'hóa đơn',
  COMPANY: 'hội viên',
};
export const unavailableText = (services: readonly string[]) =>
  services.map((service) => SERVICE_NAMES[service] ?? service).join(', ');
