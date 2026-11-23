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
  return {
    path,
    lazy: async () => {
      const Page = await load();
      return {
        Component: () => (
          <RequireCommunityPermission permission={permission}>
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

const news = () => import('./pages/NewsMemberPages');
const noticeMember = () => import('./pages/NoticeMemberPages');
const surveyMember = () => import('./pages/SurveyMemberPages');
const votingMember = () => import('./pages/VotingMemberPages');

/** Children of `/business` rendered inside BusinessCommunityScope. */
export const communityOwnerRoutes: RouteObject[] = [
  {
    path: 'community',
    lazy: async () => ({
      Component: (await import('./pages/CommunityHomePage')).CommunityMemberHomePage,
    }),
  },
  { path: 'community/news', lazy: async () => ({ Component: (await news()).NewsFeedPage }) },
  {
    path: 'community/news/:articleId',
    lazy: async () => ({ Component: (await news()).NewsArticlePage }),
  },
  {
    path: 'community/notices',
    lazy: async () => ({ Component: (await noticeMember()).MyNoticesPage }),
  },
  {
    path: 'community/notices/:noticeId',
    lazy: async () => ({ Component: (await noticeMember()).MyNoticePage }),
  },
  {
    path: 'community/surveys',
    lazy: async () => ({ Component: (await surveyMember()).AvailableSurveysPage }),
  },
  {
    path: 'community/surveys/:surveyId',
    lazy: async () => ({ Component: (await surveyMember()).SurveyResponsePage }),
  },
  {
    path: 'community/voting',
    lazy: async () => ({ Component: (await votingMember()).AvailableVotingPage }),
  },
  {
    path: 'community/voting/:sessionId',
    lazy: async () => ({ Component: (await votingMember()).VotingBallotPage }),
  },
];
