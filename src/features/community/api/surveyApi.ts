import type {
  CommunityPage,
  PageQuery,
  SurveyDto,
  SurveyResults,
  SurveyStatus,
  SurveySummary,
  SurveyTextAnswer,
  SurveyResponseDetail,
  SurveyWriteRequest,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

export type SurveyCommand = 'open' | 'close' | 'cancel';

export const surveyApi = {
  list: (tenantId: string, query: PageQuery & { status?: SurveyStatus }, signal?: AbortSignal) =>
    read<CommunityPage<SurveySummary>>(tenantId, '/surveys', signal, query),
  get: (tenantId: string, surveyId: string, signal?: AbortSignal) =>
    read<SurveyDto>(tenantId, `/surveys/${id(surveyId)}`, signal),
  create: (tenantId: string, body: SurveyWriteRequest, signal?: AbortSignal) =>
    write<SurveyDto>(tenantId, '/surveys', 'POST', body, signal),
  update: (tenantId: string, surveyId: string, body: SurveyWriteRequest, signal?: AbortSignal) =>
    write<SurveyDto>(tenantId, `/surveys/${id(surveyId)}`, 'PUT', body, signal),
  transition: (tenantId: string, surveyId: string, command: SurveyCommand, signal?: AbortSignal) =>
    write<SurveyDto>(tenantId, `/surveys/${id(surveyId)}/${command}`, 'POST', undefined, signal),
  results: (tenantId: string, surveyId: string, signal?: AbortSignal) =>
    read<SurveyResults>(tenantId, `/surveys/${id(surveyId)}/results`, signal),
  responses: (tenantId: string, surveyId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<SurveyResponseDetail>>(
      tenantId,
      `/surveys/${id(surveyId)}/responses`,
      signal,
      query,
    ),

  textAnswers: (
    tenantId: string,
    surveyId: string,
    questionId: string,
    query: PageQuery,
    signal?: AbortSignal,
  ) =>
    read<CommunityPage<SurveyTextAnswer>>(
      tenantId,
      `/surveys/${id(surveyId)}/questions/${id(questionId)}/text-answers`,
      signal,
      query,
    ),
};
