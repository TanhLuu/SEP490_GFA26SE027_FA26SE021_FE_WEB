export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export function documentFileError(file: File): string | null {
  if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) return 'Chọn tệp từ 1 byte đến 10 MB.';
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type))
    return 'Chỉ chấp nhận PDF, PNG hoặc JPEG.';
  return null;
}
