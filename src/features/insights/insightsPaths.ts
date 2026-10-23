import type { ReportCode } from './model/contracts';

const e = encodeURIComponent;

/** Association reporting (`/association/insights/*`). */
export const insightsPaths = {
  dashboard: '/association/insights',
  report: (code: ReportCode) => `/association/insights/reports/${e(code)}`,
  engagement: '/association/insights/engagement',
  audit: '/association/insights/audit',
} as const;
