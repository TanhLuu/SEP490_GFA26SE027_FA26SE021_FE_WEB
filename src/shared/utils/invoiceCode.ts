/**
 * Invoice codes end with a 32-character identifier. Screens show the date and its first 8 characters, which stays
 * unique in practice and still finds the invoice when typed into a search box; other codes are shown as they are.
 */
export function shortInvoiceCode(code: string | null | undefined): string {
  return (code ?? '').replace(/^(INV-\d{8}-[0-9a-f]{8})[0-9a-f]{24}$/i, '$1');
}

/** Same rule for the generated code of an association: TEN- and the first 8 characters. */
export function shortTenantCode(code: string): string {
  return code.replace(/^(TEN-[0-9a-f]{8})[0-9a-f]{24}$/i, '$1');
}
