/** Longest phone a box accepts: "+84 901.234.567" is typed longer than the ten digits kept. */
export const PHONE_INPUT_MAX_LENGTH = 20;

/** Drops the spaces, dots and "+84" people type or paste; the Backend stores ten digits starting with 0. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s.()-]/g, '').replace(/^\+?84(?=[0-9]{9}$)/, '0');
}

/** Phone stays optional; supplied values follow the same domestic format as the Backend. */
export function validatePhone(value: string): string | undefined {
  const phone = normalizePhone(value);
  return phone && !/^0[0-9]{9}$/.test(phone)
    ? 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.'
    : undefined;
}
