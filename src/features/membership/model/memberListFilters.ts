const DAY = 86_400_000;

/** Status filter of the member list for members in use whose term ends within a week. */
export const EXPIRING = 'EXPIRING';
export const expiringMembersPath = `/association/memberships?status=${EXPIRING}`;

/** Members in use whose term ends within 7 days: the overview's count and the list behind it ask for the same rows. */
export const expiringMembersQuery = () => ({
  status: 'ACTIVE',
  endsBefore: new Date(Date.now() + 7 * DAY).toISOString(),
});
