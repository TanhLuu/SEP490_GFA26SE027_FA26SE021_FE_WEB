import { getErrorMessage, normalizeError } from '@/core/errors';
import { megabytes, type KnowledgeLimits } from './knowledgeContracts';

const UNREADABLE =
  'Không mở được tệp. Tệp có thể bị hỏng, có mật khẩu hoặc bị đổi đuôi. Hãy bỏ mật khẩu, lưu thành tệp Word (.docx) mới rồi chọn lại.';
const AI_OFFLINE = 'Chưa kết nối được với AI. Vui lòng thử lại sau ít phút.';
const NOT_PROCESSED =
  'Tệp đã được lưu nhưng AI chưa xử lý xong. Chọn “Thay thế” ở tài liệu này để tải lại.';

/** `limits` is null only when the server limits could not be loaded. */
type Limits = KnowledgeLimits | null;

function tooLong(limits: Limits): string {
  const fix = 'Hãy rút gọn hoặc tách thành nhiều tệp rồi chọn lại.';
  if (!limits?.maxPages) return `Tài liệu dài hơn số trang AI nhận được. ${fix}`;
  // The AI counts pages by length, so Word may show fewer pages than the AI does.
  const rule = limits.charactersPerPage
    ? ` AI tính khoảng ${limits.charactersPerPage.toLocaleString('vi-VN')} ký tự là một trang, nên số trang có thể nhiều hơn số bạn thấy trong Word.`
    : '';
  return `Tài liệu dài hơn ${limits.maxPages} trang nên AI không nhận.${rule} ${fix}`;
}

function tooLarge(limits: Limits, bytes?: number): string {
  const size = bytes ? `Tệp nặng ${megabytes(bytes)} MB, vượt mức` : 'Tệp vượt mức';
  const maximum = limits ? `tối đa ${megabytes(limits.maxFileBytes)} MB` : 'dung lượng cho phép';
  return `${size} ${maximum}. Hãy bớt ảnh trong tệp hoặc tách thành nhiều tệp rồi chọn lại.`;
}

function unsupported(limits: Limits): string {
  const accepted = limits ? ` AI chỉ nhận tệp ${limits.allowedFileTypes.join(', ')}.` : '';
  return `Loại tệp này không dùng được.${accepted} Hãy lưu nội dung thành tệp Word (.docx) rồi chọn lại.`;
}

/** Why the file itself was refused before anything was saved, and how to fix it. */
function fileError(code: string, limits: Limits): string | undefined {
  switch (code) {
    case 'AI_DOCUMENT_TOO_MANY_PAGES':
    case 'AI_CONTEXT_DOCUMENT_TOO_LARGE':
      return tooLong(limits);
    case 'AI_DOCUMENT_FILE_TOO_LARGE':
    case 'KNOWLEDGE_DOCUMENT_FILE_TOO_LARGE':
    case 'REQUEST_TOO_LARGE':
      return tooLarge(limits);
    case 'AI_DOCUMENT_UNSUPPORTED_TYPE':
    case 'KNOWLEDGE_DOCUMENT_TYPE_NOT_ALLOWED':
      return unsupported(limits);
    default:
      return FILE_ERRORS[code];
  }
}

const FILE_ERRORS: Record<string, string> = {
  AI_DOCUMENT_INVALID_FILE: UNREADABLE,
  KNOWLEDGE_DOCUMENT_INVALID: UNREADABLE,
  AI_DOCUMENT_EXTRACTION_FAILED:
    'Chưa đọc được nội dung tệp. Hãy lưu thành tệp Word (.docx) mới rồi chọn lại.',
  AI_DOCUMENT_TEXT_NOT_FOUND:
    'Không tìm thấy chữ trong tệp. Tệp chỉ có ảnh chụp hoặc bản quét thì AI không đọc được.',
  AI_DOCUMENT_INVALID_ENCODING:
    'Tệp TXT bị lỗi chữ. Hãy mở bằng Notepad, chọn “Save as”, ở ô Encoding chọn UTF-8, lưu rồi chọn lại tệp.',
  AI_DOCUMENT_UNSUPPORTED_STRUCTURE:
    'AI chưa đọc được cách trình bày của tệp Word này. Hãy chấp nhận hết các chỉnh sửa đang theo dõi (Track Changes), đổi số thứ tự tự động, chú thích và công thức thành chữ thường, lưu rồi chọn lại tệp.',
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
  if (file.size > limits.maxFileBytes) return tooLarge(limits, file.size);
  const extension = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
  return limits.allowedFileTypes.includes(extension) ? null : unsupported(limits);
}

/** What went wrong with one uploaded file, and whether the remaining files can still be sent. */
export function uploadFailure(failure: unknown, limits: Limits): UploadFailure {
  const error = normalizeError(failure);
  const code = error.code ?? '';
  const refused = fileError(code, limits);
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
export function failedDocumentReason(code: string | null | undefined, limits: Limits): string {
  return fileError(code ?? '', limits) ?? NOT_PROCESSED;
}
