# B2B Business post contracts

All routes use the Gateway `/b2b-networking` prefix and the authenticated Business Owner's Company context.

- One post source: `BusinessNeed`, API `/api/companies/{companyId}/b2b/needs`, directions `BUY` / `SELL`. Business creates drafts, publishes, edits, pauses and closes its own posts. AA cannot create or manage posts or connections for a Business.
- Discovery: GET `/api/tenants/{tenantId}/b2b/needs` and `/needs/{businessNeedId}`. Only currently visible, effective posts are disclosed.
- Matching for the post owner: existing `/api/companies/{companyId}/b2b/needs/{businessNeedId}/recommendations`.
- Matching for the suggested Business: GET `/api/companies/{companyId}/b2b/recommended-posts?tenantId=...&page=1&pageSize=20`. Returns `items,page,pageSize,totalCount`; each item has `businessNeedId,companyId,companyName,title,description,needType,recommendedAt`. Read-only, rechecks visibility/active membership/blocking/dismissal; does not create a connection.
- Bookmarks: GET/POST `/api/companies/{companyId}/b2b/saved-posts`; POST body `{businessNeedId}`. Response `savedPostId,businessNeedId,savedAt,title`. DELETE `.../saved-posts/{savedPostId}` removes the current owner's bookmark.
- Connection: Business B opens A's post and sends a request with `sourceType=BUSINESS_NEED` / `sourceRefId=businessNeedId`. Only recipient A may accept or decline. Messaging/meetings require the accepted connection.
- AA opportunity CRUD, opportunity invitations/recommendations and AA introductions were removed. No caller should use them. Business-to-Business referrals remain and no longer include `tradeOpportunityId`.
- AA configures access/quotas through membership packages and reads B2B analytics. Backend continues to enforce package/member boundaries; hidden UI alone is never authorization.

The conversation message response retains `partnerReceipt: {deliveredAt,readAt} | null`: only messages sent by the actual caller account receive the partner's aggregate receipt. Private participant data is not disclosed to AA.
