import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router';
import { RequireCommunityPermission } from './components/CommunityScopes';
import { COMMUNITY_PERMISSIONS as P, type CommunityPermission } from './model/permissions';

/** Lazy page wrapped in the live-permission UX gate (Community still authorizes every call). */
export function gated(
  path: string,
  permission: CommunityPermission,
  load: () => Promise<() => ReactElement>,
): RouteObject {
  const changes = /\/(new|edit)$/.test(path);
  return {
    path,
    lazy: async () => {
      const Page = await load();
      return {
        Component: () => (
          <RequireCommunityPermission permission={permission} changes={changes}>
            <Page />
          </RequireCommunityPermission>
        ),
      };
    },
  };
}

const articles = () => import('./pages/ArticleAdminPages');
const notices = () => import('./pages/NoticeAdminPages');
const surveys = () => import('./pages/SurveyAdminPages');
const voting = () => import('./pages/VotingAdminPages');

/** Children of `/association` rendered inside CommunityAuthorityScope. */
export const communityAssociationRoutes: RouteObject[] = [
  gated('community/content', P.contentRead, async () => (await articles()).ArticleListPage),
  gated('community/content/new', P.contentManage, async () => (await articles()).ArticleEditorPage),
  gated(
    'community/content/:articleId',
    P.contentRead,
    async () => (await articles()).ArticleDetailPage,
  ),
  gated(
    'community/content/:articleId/edit',
    P.contentManage,
    async () => (await articles()).ArticleEditorPage,
  ),
  gated('community/notices', P.contentManage, async () => (await notices()).NoticeListPage),
  gated('community/notices/new', P.contentManage, async () => (await notices()).NoticeSendPage),
  gated(
    'community/notices/:noticeId',
    P.contentManage,
    async () => (await notices()).NoticeDetailPage,
  ),
  gated('community/surveys', P.surveyRead, async () => (await surveys()).SurveyListPage),
  gated('community/surveys/new', P.surveyManage, async () => (await surveys()).SurveyEditorPage),
  gated(
    'community/surveys/:surveyId',
    P.surveyRead,
    async () => (await surveys()).SurveyDetailPage,
  ),
  gated(
    'community/surveys/:surveyId/edit',
    P.surveyManage,
    async () => (await surveys()).SurveyEditorPage,
  ),
  gated('community/voting', P.votingRead, async () => (await voting()).VotingListPage),
  gated('community/voting/new', P.votingManage, async () => (await voting()).VotingEditorPage),
  gated('community/voting/:sessionId', P.votingRead, async () => (await voting()).VotingDetailPage),
  gated(
    'community/voting/:sessionId/edit',
    P.votingManage,
    async () => (await voting()).VotingEditorPage,
  ),
];
