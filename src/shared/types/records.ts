import { AppError } from '@/core/errors';
export type Row = Record<string, unknown>;
export function row(value: unknown): Row {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new AppError({ category: 'unexpected' });
  return value as Row;
}
export function rows(value: unknown): Row[] {
  if (!Array.isArray(value)) throw new AppError({ category: 'unexpected' });
  return value.map(row);
}
export function text(value: Row, key: string): string {
  return value[key] === null || value[key] === undefined ? '' : String(value[key]);
}
export function version(value: Row): number {
  if (
    typeof value.version !== 'number' ||
    !Number.isSafeInteger(value.version) ||
    value.version < 0
  )
    throw new AppError({ category: 'unexpected' });
  return value.version;
}
export function isReference(value: string): boolean {
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) &&
    value !== '00000000-0000-0000-0000-000000000000'
  );
}
