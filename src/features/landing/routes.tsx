import type { RouteObject } from 'react-router';
import { AssociationNewsLayout } from './components/AssociationNewsLayout';

export const associationPublicNewsRoutes: RouteObject[] = [
  {
    path: 'tin-tuc',
    element: <AssociationNewsLayout />,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('./pages/AssociationNewsPages')).AssociationNewsListPage,
        }),
      },
      {
        path: ':articleId',
        lazy: async () => ({
          Component: (await import('./pages/AssociationNewsPages')).AssociationNewsArticlePage,
        }),
      },
    ],
  },
];
