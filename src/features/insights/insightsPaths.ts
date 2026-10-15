import type { ReportCode } from './model/contracts';

const e = encodeURIComponent;

/** Association reporting (`/association/insights/*`). */
export const insightsPaths = {
  dashboard: '/association/insights',
  report: (code: ReportCode) => `/association/insights/reports/${e(code)}`,
  engagement: '/association/insights/engagement',
  audit: '/association/insights/audit',
} as const;

/** SUPER_ADMIN platform reporting (`/admin/insights/*`). */
export const adminInsightsPaths = {
  home: '/admin/insights',
  audit: '/admin/insights/audit',
  engagement: '/admin/insights/engagement',
} as const;
