import { getErrorMessage, type AppError } from '@/core/errors';

export interface AiProvider {
  id: string;
  code: string;
  displayName: string;
  baseUrl: string;
  isEnabled: boolean;
  /** Requests the model server runs at once (its OLLAMA_NUM_PARALLEL); shared by providers on the same address. */
  maxConcurrency: number;
  createdAt: string;
  updatedAt: string;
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
  createdAt: string;
  updatedAt: string;
}

/** One association on the statistics table: this month's member questions, analyses and AI request outcomes. */
export interface AiTenantUsageRow {
  tenantId: string;
  tenantCode: string;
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
  periodEnd: string;
}
export interface AiConnectionResult {
  success: boolean;
  code: string;
  providerCode: string;
  modelCode: string | null;
  modelAvailable: boolean | null;
  modelKindSupported?: boolean | null;
  checkedAt: string;
}
export function aiError(error: AppError) {
  const messages: Record<string, string> = {
    AI_USAGE_LIMIT_NOT_CONFIGURED:
      'Gói dịch vụ chưa có đủ hạn mức AI. Hãy cập nhật gói và đồng bộ quyền AI.',
    AI_CONFIGURATION_INVALID:
      'Cấu hình máy chủ AI chưa hợp lệ. Vui lòng kiểm tra kết nối và mô hình.',
    AI_MODEL_NOT_CONFIGURED:
      'Chưa xác định được model dùng chung. Vui lòng chọn model Chat và Embedding.',
    AI_RUNTIME_RESOURCE_IN_USE:
      'Cấu hình này đang được dùng chung. Hãy chọn model/provider thay thế trước khi tắt hoặc xóa.',
    AI_RUNTIME_MODEL_INVALID: 'Chọn model đang bật và đúng loại Chat/Embedding.',
    AI_RUNTIME_CONNECTION_FAILED:
      'Không thể xác nhận kết nối với model đã chọn. Kiểm tra kết nối trước khi sử dụng.',
    AI_EMBEDDING_REINDEX_CONFIRMATION_REQUIRED:
      'Đổi embedding cần xác nhận lập lại chỉ mục dữ liệu.',
    AI_ADMIN_NOT_CONFIGURED: 'Kết nối quản trị AI chưa được cấu hình tại Backend.',
    AI_ADMIN_UNAVAILABLE: 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.',
    AI_ADMIN_HISTORICAL_IDENTITY_CONFLICT:
      'Cấu hình đã có lịch sử sử dụng. Hãy tạo mô hình mới nếu cần đổi mô hình thực thi.',
    AI_ADMIN_PROVIDER_CONFIGURATION_INVALID: 'Địa chỉ API chưa hợp lệ.',
    AI_ADMIN_PROVIDER_HAS_MODELS:
      'Nhà cung cấp còn mô hình. Hãy xóa các mô hình chưa sử dụng trước.',
    AI_ADMIN_RESOURCE_IN_USE:
      'Không thể xóa vì đã có lịch sử sử dụng hoặc dữ liệu đang tham chiếu. Bạn có thể tắt cấu hình.',
    AI_ADMIN_CONTEXT_WINDOW_EXCEEDS_SERVER:
      'Cửa sổ ngữ cảnh vượt mức máy chủ model nạp (OLLAMA_CONTEXT_LENGTH). Hãy nhập giá trị nhỏ hơn hoặc để trống.',
    AI_ADMIN_MODEL_KIND_ALREADY_CONFIGURED:
      'Mô hình này đã có cấu hình cho chức năng đã chọn. Hãy sửa cấu hình đó hoặc chọn chức năng khác.',
    AI_ADMIN_MODEL_KIND_UNSUPPORTED:
      'Mô hình không hỗ trợ chức năng đã chọn. Hãy chọn đúng Chat hoặc Embedding.',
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
  configurationSource: 'DEPLOYMENT' | 'ADMIN_CONFIGURATION';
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
