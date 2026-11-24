import type { RouteObject } from 'react-router';

const page = (path: string, load: () => Promise<() => React.ReactElement>): RouteObject => ({
  path,
  lazy: async () => ({ Component: await load() }),
});

export const networkingAdminRoutes: RouteObject[] = [
  page(
    'product-categories',
    async () => (await import('./pages/admin/ProductCategoriesPage')).ProductCategoriesPage,
  ),
  page(
    'measurement-units',
    async () => (await import('./pages/admin/MeasurementUnitsPage')).MeasurementUnitsPage,
  ),
];
