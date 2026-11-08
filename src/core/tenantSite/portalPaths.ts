/** Pages of an association's public portal (`<subdomain>.<base domain>`) that are linked from elsewhere. */
export const publicNewsPaths = {
  list: '/tin-tuc',
  detail: (articleId: string) => `/tin-tuc/${encodeURIComponent(articleId)}`,
};
