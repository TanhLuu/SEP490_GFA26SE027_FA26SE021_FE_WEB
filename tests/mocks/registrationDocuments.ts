import type {
  RegistrationDocumentChecklist,
  RegistrationDocumentType,
} from '@/features/company/model/documentTypes';
export const legalType: RegistrationDocumentType = {
  documentTypeId: 'legal',
  code: 'BUSINESS_REGISTRATION_CERTIFICATE',
  name: 'Giấy chứng nhận đăng ký doanh nghiệp',
  status: 'ACTIVE',
  isRequired: true,
  isSystemRequired: true,
  version: 0,
};
export function documentChecklist(
  codes: string[] = [],
  types: RegistrationDocumentType[] = [legalType],
): RegistrationDocumentChecklist {
  const missingTypes = types
    .filter((x) => x.isRequired && !codes.includes(x.code))
    .map(({ code, name }) => ({ code, name }));
  return {
    types,
    missingTypes,
    isComplete: types.some((x) => x.isRequired) && missingTypes.length === 0,
  };
}
