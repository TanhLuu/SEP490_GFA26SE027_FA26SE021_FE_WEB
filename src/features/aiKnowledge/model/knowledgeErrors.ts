import { getErrorMessage, normalizeError } from '@/core/errors';
import type { KnowledgeLimits } from './knowledgeContracts';

const TOO_LONG =
  'Tài liệu dài hơn số trang cho phép. Hãy rút gọn hoặc tách thành nhiều tệp rồi chọn lại.';
const TOO_LARGE = 'Tệp vượt dung lượng cho phép.';
const UNSUPPORTED = 'Loại tệp này chưa được hỗ trợ. Hãy lưu thành tệp Word (.docx) rồi chọn lại.';
const UNREADABLE =
  'Tệp bị hỏng, có mật khẩu hoặc nội dung không khớp với đuôi tệp. Hãy mở lại, lưu thành tệp mới rồi chọn lại.';
const AI_OFFLINE = 'Chưa kết nối được với AI. Vui lòng thử lại sau ít phút.';
const NOT_PROCESSED =
  'Tệp đã được lưu nhưng AI chưa xử lý xong. Chọn “Thay thế” ở tài liệu này để tải lại.';

/** The file itself was refused before anything was saved. The reason says how to fix it. */
const FILE_ERRORS: Record<string, string> = {
  AI_DOCUMENT_TOO_MANY_PAGES: TOO_LONG,
  AI_CONTEXT_DOCUMENT_TOO_LARGE: TOO_LONG,
  AI_DOCUMENT_FILE_TOO_LARGE: TOO_LARGE,
  KNOWLEDGE_DOCUMENT_FILE_TOO_LARGE: TOO_LARGE,
  AI_DOCUMENT_UNSUPPORTED_TYPE: UNSUPPORTED,
  KNOWLEDGE_DOCUMENT_TYPE_NOT_ALLOWED: UNSUPPORTED,
  AI_DOCUMENT_INVALID_FILE: UNREADABLE,
  KNOWLEDGE_DOCUMENT_INVALID: UNREADABLE,
  AI_DOCUMENT_EXTRACTION_FAILED:
    'Chưa đọc được nội dung tệp. Hãy lưu thành tệp Word (.docx) mới rồi chọn lại.',
  AI_DOCUMENT_TEXT_NOT_FOUND:
    'Không tìm thấy chữ trong tệp. Tệp chỉ có ảnh chụp hoặc bản quét thì AI không đọc được.',
  AI_DOCUMENT_INVALID_ENCODING:
    'Tệp TXT bị lỗi chữ. Hãy mở bằng Notepad, chọn “Save as”, ở ô Encoding chọn UTF-8, lưu rồi chọn lại tệp.',
  AI_DOCUMENT_UNSUPPORTED_STRUCTURE:
    'Chưa đọc được cách trình bày của tệp Word này. Hãy chấp nhận hết các chỉnh sửa đang theo dõi (Track Changes), chuyển số thứ tự và chú thích thành chữ thường, lưu rồi chọn lại tệp.',
  AI_DOCUMENT_ARCHIVE_UNSAFE:
    'Tệp Word có macro hoặc tệp khác được nhúng bên trong nên bị từ chối. Hãy bỏ phần đó, lưu thành .docx rồi chọn lại.',
};

/** Reasons that belong to a stored document or to the whole list, not to the chosen file. */
const DOCUMENT_ERRORS: Record<string, string> = {
  AI_DOCUMENT_SYNC_UNAVAILABLE: AI_OFFLINE,
  AI_DOCUMENT_SYNC_TIMEOUT: AI_OFFLINE,
  AI_SYNC_NOT_CONFIGURED: AI_OFFLINE,
  KNOWLEDGE_DOCUMENT_LIMIT_REACHED:
    'Đã đủ số tài liệu được lưu. Hãy thay thế hoặc xóa một tài liệu không còn dùng.',
  KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE:
    'Chưa xóa xong. Tài liệu không còn được dùng để trả lời; hãy chọn “Thử xóa lại”.',
  KNOWLEDGE_DOCUMENT_DELETING: 'Tài liệu đang chờ xóa. Hãy hoàn tất việc xóa trước.',
  KNOWLEDGE_DOCUMENT_PROCESSING: 'Tài liệu đang được xử lý. Vui lòng chờ ít phút.',
  KNOWLEDGE_DOCUMENT_NOT_READY: 'Tài liệu chưa sẵn sàng. Hãy thay thế bằng tệp khác.',
  KNOWLEDGE_DOCUMENT_NOT_FOUND: 'Tài liệu không còn trong danh sách.',
  CONCURRENCY_CONFLICT:
    'Tài liệu vừa được thay đổi ở nơi khác. Danh sách đã được tải lại, hãy kiểm tra rồi thực hiện lại.',
};

/** The AI could not read the file yet, so no document was created and the same file can be sent again. */
const NOTHING_SAVED = new Set([
  'KNOWLEDGE_DOCUMENT_PREVIEW_UNAVAILABLE',
  'KNOWLEDGE_DOCUMENT_PREVIEW_TIMEOUT',
  'AI_SYNC_NOT_CONFIGURED',
]);
/** The document was created, then the AI failed: it stays in the list as a failed document. */
const SAVED_NOT_PROCESSED = new Set([
  'AI_DOCUMENT_SYNC_UNAVAILABLE',
  'AI_DOCUMENT_SYNC_TIMEOUT',
  'AI_DOCUMENT_INVALID_RESPONSE',
]);

export interface UploadFailure {
  /**
   * `file`: this file was refused, the others are not affected · `retry`: nothing was saved, send it
   * again later · `stop`: do not continue (saved but not processed, no room left, unknown result).
   */
  kind: 'file' | 'retry' | 'stop';
  message: string;
}

/** Checks the browser can do before sending; null when the file can be sent. */
export function fileProblem(file: File, limits: KnowledgeLimits): string | null {
  if (!file.size) return 'Tệp không có nội dung.';
  if (file.size > limits.maxFileBytes) return TOO_LARGE;
  const extension = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
  return limits.allowedFileTypes.includes(extension) ? null : UNSUPPORTED;
}

/** What went wrong with one uploaded file, and whether the remaining files can still be sent. */
export function uploadFailure(failure: unknown): UploadFailure {
  const error = normalizeError(failure);
  const code = error.code ?? '';
  const refused = FILE_ERRORS[code];
  if (refused) return { kind: 'file', message: refused };
  if (NOTHING_SAVED.has(code))
    return error.status === 400
      ? {
          // The AI read the file but refused its content: it looks like it holds a password or a secret key.
          kind: 'file',
          message:
            'Tài liệu có nội dung giống mật khẩu hoặc mã bí mật nên bị từ chối. Hãy xóa phần đó rồi chọn lại tệp.',
        }
      : { kind: 'retry', message: AI_OFFLINE };
  if (SAVED_NOT_PROCESSED.has(code)) return { kind: 'stop', message: NOT_PROCESSED };
  if (error.category === 'network' || error.category === 'server')
    return {
      kind: 'stop',
      message:
        'Chưa rõ tệp đã được lưu hay chưa. Hãy kiểm tra danh sách tài liệu trước khi tải lại.',
    };
  return { kind: 'stop', message: DOCUMENT_ERRORS[code] ?? getErrorMessage(error) };
}

/** Message of a failed action on a stored document (stop using, use again, delete). */
export function documentErrorMessage(failure: unknown): string {
  const error = normalizeError(failure);
  return DOCUMENT_ERRORS[error.code ?? ''] ?? getErrorMessage(error);
}

/** Why a stored document failed; it can only be replaced or deleted. */
export function failedDocumentReason(code: string | null | undefined): string {
  return FILE_ERRORS[code ?? ''] ?? NOT_PROCESSED;
}
