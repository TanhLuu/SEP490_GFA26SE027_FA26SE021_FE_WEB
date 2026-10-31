export const publicNewsPaths = {
  list: '/tin-tuc',
  detail: (articleId: string) => `/tin-tuc/${encodeURIComponent(articleId)}`,
};

const DATE = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long' });
export function publicNewsDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : DATE.format(date);
}
