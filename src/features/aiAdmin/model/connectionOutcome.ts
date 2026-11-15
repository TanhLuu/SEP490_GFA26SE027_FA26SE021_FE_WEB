import type { AiConnectionResult } from './contracts';

export type ConnectionKind = 'providers' | 'models';

export interface ConnectionOutcome {
  tone: 'success' | 'warning' | 'danger';
  /** Fits on the test button. */
  label: string;
  /** Full explanation: the button tooltip and the screen-reader announcement. */
  message: string;
}

const connectionMessages: Record<string, string> = {
  AI_CONNECTION_OK: 'Kết nối thành công',
  AI_CONNECTION_FAILED: 'Không thể kết nối nhà cung cấp. Kiểm tra địa chỉ API.',
  AI_CONNECTION_MODELS_UNSUPPORTED: 'Nhà cung cấp không hỗ trợ kiểm tra danh sách mô hình.',
  AI_CONNECTION_RATE_LIMITED: 'Nhà cung cấp đang giới hạn yêu cầu. Hãy thử lại sau.',
  AI_CONNECTION_INVALID_RESPONSE: 'Máy chủ AI trả dữ liệu không đúng định dạng.',
  AI_CONNECTION_MODEL_NOT_FOUND: 'Không tìm thấy mô hình tại nhà cung cấp.',
  AI_CONNECTION_MODEL_KIND_UNSUPPORTED: 'Mô hình không hỗ trợ chức năng đã chọn.',
  AI_CONNECTION_TIMEOUT: 'Kết nối quá thời gian chờ. Hãy thử lại.',
  AI_CONNECTION_CONFIGURATION_INVALID: 'Địa chỉ API hoặc biến môi trường chứa khóa chưa hợp lệ.',
};

/** What the last connection test means; null before the first test. */
export function connectionOutcome(
  kind: ConnectionKind,
  result: AiConnectionResult | null,
  error: string | null,
): ConnectionOutcome | null {
  if (error) return { tone: 'danger', label: 'Kết nối lỗi', message: error };
  if (!result) return null;
  if (kind === 'models' && result.success)
    return result.modelKindSupported === true
      ? {
          tone: 'success',
          label: 'Kết nối thành công',
          message: 'Mô hình hỗ trợ chức năng đã chọn.',
        }
      : {
          tone: 'warning',
          label: 'Chưa xác minh',
          message: 'Đã tìm thấy mô hình; chưa xác minh được chức năng hỗ trợ.',
        };
  const message =
    connectionMessages[result.code] ??
    (result.success ? 'Kết nối thành công' : 'Không thể kiểm tra kết nối.');
  return result.success
    ? { tone: 'success', label: 'Kết nối thành công', message }
    : { tone: 'danger', label: 'Kết nối lỗi', message };
}
