import { getErrorMessage, type AppError } from '@/core/errors';

export interface AiProvider {
  id: string;
  code: string;
  displayName: string;
  baseUrl: string;
  isEnabled: boolean;
  /** Requests the model server runs at once (its OLLAMA_NUM_PARALLEL); shared by providers on the same address. */
  maxConcurrency: number;
}
export interface AiModel {
  id: string;
  providerId: string;
  code: string;
  displayName: string;
  providerModelName: string;
  modelKind: 'CHAT' | 'EMBEDDING';
  contextWindow: number | null;
  maxOutputTokens: number | null;
  isEnabled: boolean;
}

/** One association on the statistics table: this month's member questions and analyses. */
export interface AiTenantUsageRow {
  tenantId: string;
  legalName: string;
  status: string;
  /** Null when the association's member questions could not be read. */
  chatQuestionsUsed: number | null;
  analysesUsed: number;
  /** Null while the association's plan has no AI analysis limit configured. */
  analysesLimit: number | null;
}
export interface AiTenantUsagePage {
  items: AiTenantUsageRow[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  periodStart: string;
}
export interface AiConnectionResult {
  success: boolean;
  code: string;
  modelKindSupported?: boolean | null;
}
export function aiError(error: AppError) {
  const messages: Record<string, string> = {
    AI_USAGE_LIMIT_NOT_CONFIGURED:
      'Gói dịch vụ chưa có đủ hạn mức AI. Hãy cập nhật gói và đồng bộ quyền AI.',
    AI_CONFIGURATION_INVALID:
      'Cấu hình máy chủ AI chưa hợp lệ. Vui lòng kiểm tra kết nối và mô hình.',
    AI_MODEL_NOT_CONFIGURED:
      'Chưa chọn mô hình dùng chung. Vui lòng chọn mô hình trả lời và mô hình tìm kiếm.',
    AI_RUNTIME_RESOURCE_IN_USE:
      'Cấu hình này đang được dùng chung. Hãy chọn mô hình khác thay thế trước khi tắt hoặc xóa.',
    AI_RUNTIME_MODEL_INVALID: 'Hãy chọn mô hình đang bật và đúng chức năng.',
    AI_RUNTIME_CONNECTION_FAILED:
      'Chưa kết nối được với mô hình đã chọn. Bấm “Kiểm tra kết nối” để xem lý do.',
    AI_EMBEDDING_REINDEX_CONFIRMATION_REQUIRED:
      'Đổi mô hình tìm kiếm cần xác nhận xử lý lại tài liệu.',
    AI_ADMIN_NOT_CONFIGURED: 'Kết nối quản trị AI chưa được cấu hình tại Backend.',
    AI_ADMIN_UNAVAILABLE: 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.',
    AI_ADMIN_HISTORICAL_IDENTITY_CONFLICT:
      'Mô hình này đã tạo dữ liệu tìm kiếm nên không đổi được tên hay chức năng. Hãy thêm mô hình mới.',
    AI_ADMIN_PROVIDER_CONFIGURATION_INVALID: 'Địa chỉ API chưa hợp lệ.',
    AI_ADMIN_PROVIDER_HAS_MODELS: 'Nhà cung cấp còn mô hình. Hãy xóa các mô hình đó trước.',
    AI_ADMIN_RESOURCE_IN_USE: 'Mô hình vừa được sử dụng nên chưa xóa được. Vui lòng thử lại.',
    AI_ADMIN_CONTEXT_WINDOW_EXCEEDS_SERVER:
      'Cửa sổ ngữ cảnh vượt mức máy chủ cho phép (OLLAMA_CONTEXT_LENGTH). Hãy nhập giá trị nhỏ hơn hoặc để trống.',
    AI_ADMIN_MODEL_KIND_ALREADY_CONFIGURED:
      'Mô hình này đã có cấu hình cho chức năng đã chọn. Hãy sửa cấu hình đó hoặc chọn chức năng khác.',
    AI_ADMIN_MODEL_KIND_UNSUPPORTED:
      'Mô hình không hỗ trợ chức năng đã chọn. Hãy chọn chức năng khác.',
    AI_ADMIN_CONFIGURATION_CONFLICT:
      'Cấu hình bị trùng hoặc vừa thay đổi. Hãy tải lại danh sách và kiểm tra chức năng của mô hình.',
    AI_ADMIN_MODEL_NOT_FOUND: 'Mô hình không còn tồn tại. Hãy tải lại danh sách.',
    AI_ADMIN_PROVIDER_NOT_FOUND: 'Nhà cung cấp không còn tồn tại. Hãy tải lại danh sách.',
    AI_INVALID_REQUEST: 'Thông tin chưa hợp lệ.',
  };
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}
interface AiRuntimeModel {
  providerCode: string;
  modelCode: string;
  displayName: string;
}
export interface AiRuntimeStatus {
  configured: boolean;
  version: string;
  defaultProviderBaseUrl?: string;
  code: string;
  chat: AiRuntimeModel | null;
  embedding: AiRuntimeModel | null;
}

export interface AiProviderRequest {
  displayName: string;
  baseUrl: string;
  isEnabled: boolean;
  maxConcurrency: number;
}
export interface AiModelRequest {
  providerCode: string;
  displayName: string;
  providerModelName: string;
  modelKind: 'CHAT' | 'EMBEDDING';
  contextWindow: number | null;
  maxOutputTokens: number | null;
  isEnabled: boolean;
}
export interface AiRuntimeSelectionRequest {
  chat: { providerCode: string; modelCode: string };
  embedding: { providerCode: string; modelCode: string };
  expectedVersion: string;
  embeddingReindexConfirmed: boolean;
}
