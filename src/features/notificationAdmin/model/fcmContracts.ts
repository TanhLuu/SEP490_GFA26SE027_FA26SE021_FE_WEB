import { getErrorMessage, type AppError } from '@/core/errors';
import { NOTIFICATION_ADMIN } from './notificationContracts';

export const FCM_CONFIGURATION = `${NOTIFICATION_ADMIN}/fcm-configuration`;
export interface FcmConfiguration {
  configured: boolean;
  enabled: boolean;
  source: 'SERVER' | 'DATABASE';
  projectId: string | null;
  clientEmail: string | null;
  credentialConfigured: boolean;
  version: number | null;
  updatedAt: string | null;
}
export interface ImportedFirebaseAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}
export interface FcmConnectionResult {
  connectionVerified: boolean;
  code: string;
}
const messages: Record<string, string> = {
  FCM_SERVICE_ACCOUNT_INVALID: 'File tài khoản dịch vụ Firebase không hợp lệ.',
  FCM_PRIVATE_KEY_INVALID:
    'Khóa riêng không hợp lệ. Hãy tải lại JSON tài khoản dịch vụ từ Firebase.',
  FCM_PRIVATE_KEY_REQUIRED: 'Hãy nhập file JSON tài khoản dịch vụ để lưu cấu hình này.',
  FCM_CREDENTIAL_UNAVAILABLE:
    'Không đọc được khóa đã lưu. Kiểm tra key ring của Notification hoặc nhập lại JSON.',
  FCM_CONFIGURATION_NOT_FOUND: 'Hãy lưu cấu hình Firebase trước khi kiểm tra.',
  FCM_AUTHENTICATION_FAILED:
    'Google từ chối xác thực hoặc tài khoản chưa có quyền gửi FCM. Kiểm tra khóa và quyền của tài khoản dịch vụ.',
  FCM_TEST_REJECTED:
    'Google chưa chấp nhận yêu cầu kiểm tra. Kiểm tra Firebase Cloud Messaging API và quyền của tài khoản dịch vụ.',
  FCM_TEST_TIMEOUT: 'Google phản hồi quá lâu. Hãy thử kiểm tra lại.',
  FCM_NOT_CONFIGURED_OR_UNAVAILABLE:
    'Chưa kết nối được Firebase. Kiểm tra cấu hình và kết nối Internet của Notification.',
};
export function fcmResultMessage(code: string): string {
  return messages[code] ?? 'Chưa xác minh được kết nối Firebase. Hãy thử lại.';
}
export function fcmError(error: AppError): string {
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}

export async function importFirebaseAccount(file: File): Promise<ImportedFirebaseAccount> {
  if (file.size > 65536) throw new Error('Chọn file JSON không quá 64 KB.');
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được file. Hãy chọn lại.'));
    reader.readAsText(file);
  });
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    throw new Error('File không đúng định dạng JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('File tài khoản dịch vụ Firebase không hợp lệ.');
  const account = value as Record<string, unknown>;
  if ('project_info' in account || 'client' in account)
    throw new Error(
      'Đây là google-services.json của Android. Hãy chọn JSON tài khoản dịch vụ trong Firebase → Project settings → Service accounts.',
    );
  if (
    account.type !== 'service_account' ||
    typeof account.project_id !== 'string' ||
    typeof account.client_email !== 'string' ||
    typeof account.private_key !== 'string' ||
    !account.project_id.trim() ||
    !account.client_email.trim() ||
    !account.private_key.trim()
  )
    throw new Error('File thiếu Project ID, email hoặc khóa riêng của tài khoản dịch vụ Firebase.');
  return {
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key,
  };
}
