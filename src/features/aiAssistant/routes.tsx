import type { RouteObject } from 'react-router';

/** Children of `/business` inside BusinessCommunityScope (BUSINESS_OWNER only). */
export const aiAssistantOwnerRoutes: RouteObject[] = [
  {
    path: 'ai-assistant',
    lazy: async () => ({
      Component: (await import('./pages/AiAssistantPage')).BusinessAiAssistantPage,
    }),
  },
];
