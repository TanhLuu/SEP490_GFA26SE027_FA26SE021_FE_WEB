import type {
  CommunityPage,
  MemberNotice,
  NoticeDto,
  NoticeRecipient,
  NoticeWriteRequest,
  PageQuery,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

/** Association side (COMMUNITY_CONTENT_MANAGE): send notices, follow who read them, remind the rest. */
export const noticeApi = {
  list: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<NoticeDto>>(tenantId, '/notices', signal, query),
  get: (tenantId: string, noticeId: string, signal?: AbortSignal) =>
    read<NoticeDto>(tenantId, `/notices/${id(noticeId)}`, signal),
  send: (tenantId: string, body: NoticeWriteRequest, signal?: AbortSignal) =>
    write<NoticeDto>(tenantId, '/notices', 'POST', body, signal),
  recipients: (
    tenantId: string,
    noticeId: string,
    query: PageQuery & { unreadOnly: boolean },
    signal?: AbortSignal,
  ) =>
    read<CommunityPage<NoticeRecipient>>(
      tenantId,
      `/notices/${id(noticeId)}/recipients`,
      signal,
      query,
    ),
  remind: (tenantId: string, noticeId: string, version: number, signal?: AbortSignal) =>
    write<NoticeDto>(tenantId, `/notices/${id(noticeId)}/reminders`, 'POST', { version }, signal),
};

/** Member side: only notices this account received; opening one records the first reading. */
export const myNoticeApi = {
  list: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<MemberNotice>>(tenantId, '/my-notices', signal, query),
  get: (tenantId: string, noticeId: string, signal?: AbortSignal) =>
    read<MemberNotice>(tenantId, `/my-notices/${id(noticeId)}`, signal),
  markRead: (tenantId: string, noticeId: string, signal?: AbortSignal) =>
    write<unknown>(tenantId, `/my-notices/${id(noticeId)}/read`, 'POST', undefined, signal),
};
