/**
 * IAM permission codes enforced by community-event-service (`CommunityPermissions`). The Web reads
 * them from live IAM effective permissions to shape navigation and actions; the service re-checks
 * every request, so these never grant anything by themselves.
 */
export const COMMUNITY_PERMISSIONS = {
  contentRead: 'COMMUNITY_CONTENT_READ',
  contentManage: 'COMMUNITY_CONTENT_MANAGE',
  surveyRead: 'COMMUNITY_SURVEY_READ',
  surveyManage: 'COMMUNITY_SURVEY_MANAGE',
  votingRead: 'COMMUNITY_VOTING_READ',
  votingManage: 'COMMUNITY_VOTING_MANAGE',
  eventRead: 'COMMUNITY_EVENT_READ',
  eventManage: 'COMMUNITY_EVENT_MANAGE',
  eventCheckIn: 'COMMUNITY_EVENT_CHECKIN',
  eventAttendanceRead: 'COMMUNITY_EVENT_ATTENDANCE_READ',
  eventAiPlan: 'COMMUNITY_EVENT_AI_PLAN',
} as const;

export type CommunityPermission =
  (typeof COMMUNITY_PERMISSIONS)[keyof typeof COMMUNITY_PERMISSIONS];
