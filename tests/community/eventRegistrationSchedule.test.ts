import { expect, test } from 'vitest';
import { availableEventCommands } from '@/features/community/model/eventModel';

const now = Date.parse('2026-12-14T03:00:00Z');
const published = {
  status: 'PUBLISHED' as const,
  visibility: 'MEMBERS_ONLY' as const,
  startsAt: '2026-12-20T03:00:00Z',
  endsAt: '2026-12-20T06:00:00Z',
};

const commands = (registrationOpensAt?: string) =>
  availableEventCommands({ ...published, registrationOpensAt }, now).map((c) => c.command);

test('WEB-COMMUNITY-009 [B] a scheduled registration cannot be opened by hand before its time', () => {
  expect(commands('2026-12-15T03:00:00Z')).toEqual(['cancel']);
});

test('WEB-COMMUNITY-010 [N] only the system opens and completes published events', () => {
  const ended = { ...published, status: 'CLOSED' as const, attendedCount: 1 };
  expect(availableEventCommands(ended, Date.parse(ended.endsAt))).toEqual([]);
  expect(commands()).toEqual(['cancel']);
  expect(commands('2026-12-14T02:59:00Z')).toEqual(['cancel']);
});

test('a draft cannot publish at the registration deadline', () => {
  const draft = {
    ...published,
    status: 'DRAFT' as const,
    registrationClosesAt: new Date(now).toISOString(),
  };
  expect(availableEventCommands(draft, now).map((c) => c.command)).toEqual(['cancel']);
  expect(availableEventCommands(draft, now - 1).map((c) => c.command)).toContain('publish');
});
