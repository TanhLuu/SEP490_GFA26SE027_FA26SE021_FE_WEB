/** Case, spacing and punctuation differ between the tax authority's record and what owners type. */
const plain = (value: string) =>
  value
    .normalize('NFC')
    .toLocaleLowerCase('vi')
    .replace(/[.,;:()"'“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const sameLegalName = (declared: string, registered: string) =>
  plain(declared) === plain(registered);

export function taxRegistryFailure(code?: string): string {
  if (code === 'COMPANY_TAX_ID_INVALID')
    return 'Mã số thuế không đúng định dạng nên không tra cứu được.';
  return 'Chưa tra cứu được lúc này. Hãy thử lại sau hoặc kiểm tra thủ công trên trang tra cứu của Cục Thuế.';
}
