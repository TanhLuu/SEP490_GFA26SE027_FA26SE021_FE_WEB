const TAX_WEIGHTS = [31, 29, 23, 19, 17, 13, 7, 5, 3];

/** Shown when a newly entered tax ID is not one the tax authority can issue. */
export const TAX_ID_RULE =
  'Mã số thuế gồm 10 chữ số, hoặc 13 chữ số dạng 0123456787-001 với chi nhánh, đơn vị phụ thuộc, và phải đúng chữ số kiểm tra.';

/** A tax ID the authority can issue: 10 digits whose last one checks the first nine, plus 001-999 for a branch. */
export function issuableTaxId(value: string): boolean {
  const match = /^([0-9]{10})(?:-?([0-9]{3}))?$/.exec(value.replace(/\s/g, ''));
  if (!match?.[1] || match[2] === '000') return false;
  const digits = [...match[1]].map(Number);
  const sum = TAX_WEIGHTS.reduce((total, weight, i) => total + weight * (digits[i] ?? 0), 0);
  return 10 - (sum % 11) === digits[9];
}
