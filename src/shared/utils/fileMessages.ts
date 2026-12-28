/** One wording for every refused upload, whichever screen it comes from. */
export const fileSizeMessage = (maximum: string, what = 'Tệp') =>
  `${what} phải có nội dung và không quá ${maximum}.`;

export const fileTypeMessage = (types: string) =>
  `Loại tệp này không dùng được. Chỉ nhận ${types}.`;

export const fileCountMessage = (added: number, place: string, limit: string) =>
  `Chỉ thêm được ${added} tệp vì ${place} nhận tối đa ${limit}.`;

export const PROOF_FILE_TYPES = 'PDF, PNG hoặc JPEG';

/** The first thing wrong with the chosen proof documents, or null when all can be sent. */
export function proofFileError(files: File[], accepted: string[], maxBytes: number): string | null {
  if (files.some((file) => !accepted.includes(file.type))) return fileTypeMessage(PROOF_FILE_TYPES);
  if (files.some((file) => file.size === 0 || file.size > maxBytes))
    return fileSizeMessage(`${maxBytes / 1024 / 1024} MB`);
  return null;
}
