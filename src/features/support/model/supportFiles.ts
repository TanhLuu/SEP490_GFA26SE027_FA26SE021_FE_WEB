import { fileSizeMessage, fileTypeMessage } from '@/shared/utils/fileMessages';

export const SUPPORT_FILE_ACCEPT = '.png,.jpg,.jpeg,.webp';
export const SUPPORT_FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const SUPPORT_FILE_MAX_BYTES = 2 * 1024 * 1024;

export function supportFileContentType(file: File): string {
  const types: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
  };
  return file.type || types[file.name.split('.').pop()?.toLowerCase() ?? ''] || '';
}

export function supportFileError(files: readonly File[]): string | null {
  if (files.length > 3) return 'Mỗi lần gửi tối đa 3 ảnh.';
  if (files.some((file) => file.size === 0 || file.size > SUPPORT_FILE_MAX_BYTES))
    return fileSizeMessage('2 MB', 'Mỗi ảnh');
  if (files.some((file) => !SUPPORT_FILE_TYPES.includes(supportFileContentType(file))))
    return fileTypeMessage('PNG, JPEG hoặc WebP');
  return null;
}
