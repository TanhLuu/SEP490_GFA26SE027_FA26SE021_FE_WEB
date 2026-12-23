/** Page number kept in the URL; anything invalid means the first page. */
export function pageParam(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page <= 100000 ? page : 1;
}
