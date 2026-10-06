import type { RouteObject } from 'react-router';
function list(
  path: string,
  kind = 'memberships',
  association = false,
  payments = false,
  offers = false,
): RouteObject {
  return {
    path,
    lazy: async () => {
      const { MembershipListPage } = await import('./pages/MembershipLists');
      return {
        Component: () => (
          <MembershipListPage
            kind={kind}
            association={association}
            payments={payments}
            offers={offers}
          />
        ),
      };
    },
  };
}
function detail(path: string, association = false): RouteObject {
  return {
    path,
    lazy: async () => {
      const { MemberDetailPage } = await import('./pages/MemberDetailPage');
      return { Component: () => <MemberDetailPage association={association} /> };
    },
  };
}
function application(path: string, association = false): RouteObject {
  return {
    path,
    lazy: async () => {
      const { ApplicationDetailPage } = await import('./pages/ApplicationDetailPage');
      return { Component: () => <ApplicationDetailPage association={association} /> };
    },
  };
}
export const membershipOwnerRoutes: RouteObject[] = [
  list('memberships'),
  detail('memberships/:id'),
  list('membership-invitations', 'membership-invitations'),
  {
    path: 'membership-applications',
    lazy: async () => ({
      Component: (await import('./pages/MembershipLists')).ApplicationLookupPage,
    }),
  },
  {
    path: 'membership-applications/new',
    lazy: async () => ({
      Component: (await import('./pages/MembershipLists')).ApplicationCreatePage,
    }),
  },
  application('membership-applications/:id'),
  list('offers', 'memberships', false, false, true),
];
export const membershipAssociationRoutes: RouteObject[] = [
  ...['membership-tiers', 'membership-requirements', 'membership-tags', 'unit-types', 'units'].map(
    (kind) => ({
      path: kind,
      lazy: async () => {
        const { CatalogPage } = await import('./pages/CatalogPage');
        return { Component: () => <CatalogPage kind={kind} /> };
      },
    }),
  ),
  {
    path: 'membership-tiers/:tierId/benefits',
    lazy: async () => {
      const { CatalogPage } = await import('./pages/CatalogPage');
      return { Component: () => <CatalogPage kind="benefits" /> };
    },
  },
  {
    path: 'units/:unitId/memberships',
    lazy: async () => ({ Component: (await import('./pages/MemberDetailPage')).UnitMembersPage }),
  },
  list('membership-applications', 'membership-applications', true),
  application('membership-applications/:id', true),
  list('membership-invitations', 'membership-invitations', true),
  list('memberships', 'memberships', true),
  detail('memberships/:id', true),
  {
    path: 'membership-changes',
    lazy: async () => ({
      Component: (await import('./pages/ScopedMemberLookup')).ScopedMemberLookup,
    }),
  },
  {
    path: 'member-offers',
    lazy: async () => {
      const { ScopedMemberLookup } = await import('./pages/ScopedMemberLookup');
      return { Component: () => <ScopedMemberLookup offers /> };
    },
  },
];
