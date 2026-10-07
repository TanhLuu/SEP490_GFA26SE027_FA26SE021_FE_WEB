import type { AssociationRegistration, RegistrationFields } from '@/features/platform';

/** Field limits of the Platform domain (AssociationRegistration / Guard). */
export const REGISTRATION_LIMITS = {
  legalName: 255,
  shortName: 100,
  contactEmail: 320,
  contactPhone: 30,
  representativeName: 150,
  representativeEmail: 320,
} as const;

export type RegistrationFormField =
  | 'legalName'
  | 'shortName'
  | 'contactEmail'
  | 'contactPhone'
  | 'addressText'
  | 'representativeName'
  | 'representativeEmail'
  | 'requestedPlanVersionId';

export type RegistrationFormValues = Record<RegistrationFormField, string>;

export const EMPTY_REGISTRATION_FORM: RegistrationFormValues = {
  legalName: '',
  shortName: '',
  contactEmail: '',
  contactPhone: '',
  addressText: '',
  representativeName: '',
  representativeEmail: '',
  requestedPlanVersionId: '',
};

export function formFromRegistration(
  registration: AssociationRegistration,
): RegistrationFormValues {
  return {
    legalName: registration.legalName,
    shortName: registration.shortName ?? '',
    contactEmail: registration.contactEmail,
    contactPhone: registration.contactPhone ?? '',
    addressText: registration.addressText ?? '',
    representativeName: registration.representativeName,
    representativeEmail: registration.representativeEmail,
    requestedPlanVersionId: registration.requestedPlanVersion?.planVersionId ?? '',
  };
}

const optional = (value: string) => (value.trim() ? value.trim() : null);

/** Trimmed request body; blank optional fields become null. */
export function toRegistrationFields(values: RegistrationFormValues): RegistrationFields {
  return {
    legalName: values.legalName.trim(),
    shortName: optional(values.shortName),
    contactEmail: values.contactEmail.trim(),
    contactPhone: optional(values.contactPhone),
    addressText: optional(values.addressText),
    representativeName: values.representativeName.trim(),
    representativeEmail: values.representativeEmail.trim(),
    requestedPlanVersionId: values.requestedPlanVersionId || null,
  };
}

function required(value: string, label: string, max: number): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return `Vui lòng nhập ${label}.`;
  return trimmed.length > max ? `${capitalize(label)} tối đa ${max} ký tự.` : undefined;
}

function limited(value: string, label: string, max: number): string | undefined {
  return value.trim().length > max ? `${capitalize(label)} tối đa ${max} ký tự.` : undefined;
}

function email(value: string, label: string, max: number): string | undefined {
  const message = required(value, label, max);
  if (message) return message;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? undefined
    : `${capitalize(label)} không hợp lệ.`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function validateRegistration(
  values: RegistrationFormValues,
): Partial<Record<RegistrationFormField, string>> {
  return {
    legalName: required(values.legalName, 'tên pháp lý', REGISTRATION_LIMITS.legalName),
    shortName: limited(values.shortName, 'tên viết tắt', REGISTRATION_LIMITS.shortName),
    contactEmail: email(values.contactEmail, 'email liên hệ', REGISTRATION_LIMITS.contactEmail),
    contactPhone: limited(values.contactPhone, 'số điện thoại', REGISTRATION_LIMITS.contactPhone),
    representativeName: required(
      values.representativeName,
      'họ tên người đại diện',
      REGISTRATION_LIMITS.representativeName,
    ),
    representativeEmail: email(
      values.representativeEmail,
      'email người đại diện',
      REGISTRATION_LIMITS.representativeEmail,
    ),
  };
}

/** Actions the applicant may take per registration status (Platform domain guards). */
export function applicantActions(status: string) {
  return {
    canEdit: status === 'DRAFT' || status === 'NEED_MORE_INFO',
    canSubmit: status === 'DRAFT',
    canWithdraw:
      status === 'DRAFT' ||
      status === 'SUBMITTED' ||
      status === 'UNDER_REVIEW' ||
      status === 'NEED_MORE_INFO',
    canAddDocument: status === 'DRAFT' || status === 'NEED_MORE_INFO',
    canDeleteDocument: status === 'DRAFT',
    canRespond: status === 'NEED_MORE_INFO',
    canPay: status === 'APPROVED',
  };
}
