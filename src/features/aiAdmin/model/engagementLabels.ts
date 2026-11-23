import { formatDateTime } from '@/shared/utils/formatDateTime';

export const when = (value: string | null) => formatDateTime(value) ?? '—';
