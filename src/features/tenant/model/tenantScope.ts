import { useAuth } from '@/core/auth';
import { platformErrorMessage, type PlatformErrorContext } from '@/features/platform';

/**
 * The tenant the signed-in ASSOCIATION_ADMIN operates: the TENANT scope IAM resolved for the
 * session. Never read from the URL, email or user input.
 */
export function useTenantId(): string | null {
  const { accessContext } = useAuth();
  return accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' || accessContext.role === 'CUSTOM') &&
    accessContext.scopeType === 'TENANT'
    ? accessContext.scopeId
    : null;
}

/**
 * Normal workspace operations need Tenant ACTIVE (409 otherwise) and a current ACTIVE subscription
 * plus live permission (403 otherwise). Subscription, support and export stay reachable.
 */
export const WORKSPACE_ERRORS: PlatformErrorContext = {
  conflict:
    'Hiệp hội chưa ở trạng thái hoạt động hoặc dữ liệu vừa thay đổi. Dữ liệu mới nhất đã được tải lại.',
  forbidden:
    'Không gian làm việc tạm khóa: hiệp hội không có kỳ đăng ký đang hiệu lực, hoặc tài khoản không có quyền với mục này.',
};

export function workspaceErrorMessage(error: unknown): string {
  return platformErrorMessage(error, WORKSPACE_ERRORS);
}
