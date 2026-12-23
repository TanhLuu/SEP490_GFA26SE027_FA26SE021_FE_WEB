/**
 * Invoice codes end with a 32-character identifier. Screens show the date and its first 8 characters, which stays
 * unique in practice and still finds the invoice when typed into a search box; other codes are shown as they are.
 */
export function shortInvoiceCode(code: string | null | undefined): string {
  return (code ?? '').replace(/^(INV-\d{8}-[0-9a-f]{8})[0-9a-f]{24}$/i, '$1');
}
