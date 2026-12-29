import { type AppError, getErrorMessage } from '@/core/errors';

import { PROMOTION_ERRORS } from './promotionContracts';

export interface PackageOption {
  packageId: string;
  name: string;
  price: number;
  billingCycle: string;
}

export const errorText = (error: AppError | undefined) =>
  error ? (PROMOTION_ERRORS[error.code ?? ''] ?? getErrorMessage(error)) : undefined;

/** Local yyyy-mm-dd of an instant, for date inputs. */
export function day(value: string | Date): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
