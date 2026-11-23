import { apiRequest, b2bPath } from '@/core/api';
import type {
  B2BPage,
  ProductCategory,
  ProductCategoryInput,
  ProductCategoryNode,
} from '../model/contracts';

const admin = '/api/admin/product-categories';
export const productCategoriesApi = {
  list: (
    query: {
      search?: string;
      active?: string;
      parentId?: string;
      rootsOnly?: boolean;
      page: number;
      pageSize: number;
    },
    signal?: AbortSignal,
  ) =>
    apiRequest<B2BPage<ProductCategory>>(b2bPath(admin), {
      authenticated: true,
      signal,
      query: {
        ...query,
        rootsOnly: query.rootsOnly ? 'true' : undefined,
        active: query.active || undefined,
        parentId: query.parentId || undefined,
      },
    }),
  tree: (signal: AbortSignal) =>
    apiRequest<ProductCategoryNode[]>(b2bPath('/api/product-categories'), {
      authenticated: true,
      signal,
    }),
  roots: async (signal: AbortSignal) => {
    const items: ProductCategory[] = [];
    for (let page = 1; ; page++) {
      const result = await productCategoriesApi.list(
        { rootsOnly: true, page, pageSize: 100 },
        signal,
      );
      items.push(...result.items);
      if (!result.items.length || items.length >= result.totalCount) return items;
    }
  },
  save: (id: string | undefined, body: ProductCategoryInput, signal?: AbortSignal) =>
    apiRequest<ProductCategory>(b2bPath(id ? `${admin}/${encodeURIComponent(id)}` : admin), {
      authenticated: true,
      method: id ? 'PUT' : 'POST',
      body,
      signal,
      replayOnUnauthorized: false,
    }),
  remove: (item: ProductCategory, signal?: AbortSignal) =>
    apiRequest<undefined>(b2bPath(`${admin}/${encodeURIComponent(item.productCategoryId)}`), {
      authenticated: true,
      method: 'DELETE',
      signal,
      query: { expectedVersion: item.version },
      replayOnUnauthorized: false,
    }),
};
