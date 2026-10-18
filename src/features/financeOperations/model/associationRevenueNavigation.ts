export const todayInVietnam = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

export function revenuePeriod(search: URLSearchParams) {
  const today = todayInVietnam();
  const fromDate = search.get('fromDate') ?? today.slice(0, 7) + '-01';
  const toDate = search.get('toDate') ?? today;
  const calendarDate = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  return {
    fromDate,
    toDate,
    valid: calendarDate(fromDate) && calendarDate(toDate) && fromDate <= toDate,
  };
}

export function revenuePage(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page <= 100000 ? page : 1;
}

export function associationReportHref(fromDate: string, toDate: string, page = 1) {
  return `/admin/finance/invoices?${new URLSearchParams({ tab: 'associations', fromDate, toDate, page: String(page) })}`;
}

export function associationInvoicesHref(
  tenantId: string,
  fromDate: string,
  toDate: string,
  reportPage = 1,
  invoicePage = 1,
) {
  return `/admin/finance/associations/${encodeURIComponent(tenantId)}/invoices?${new URLSearchParams({ fromDate, toDate, reportPage: String(reportPage), invoicePage: String(invoicePage) })}`;
}
