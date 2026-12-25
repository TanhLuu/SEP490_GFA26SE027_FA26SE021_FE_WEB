import { type AssociationDocumentType } from '@/features/platform';

export const ACCEPTED = ['application/pdf', 'image/png', 'image/jpeg'];

export const MAX_BYTES = 5 * 1024 * 1024;

/** Files of one change request. */
export const MAX_FILES = 5;

export const typeOptions = (types: readonly AssociationDocumentType[]) => [
  { value: '', label: 'Chọn loại giấy tờ' },
  ...types.map((type) => ({ value: type.code, label: type.name })),
];
