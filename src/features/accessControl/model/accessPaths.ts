const STAFF = '/association/access/staff';

/** The roles tab of the association's access page. */
export const ROLES_PATH = `${STAFF}?tab=roles`;
/** The Staff list narrowed to the people who hold this role now. */
export const roleHoldersPath = (roleId: string) =>
  `${STAFF}?status=ACTIVE&role=${encodeURIComponent(roleId)}`;
