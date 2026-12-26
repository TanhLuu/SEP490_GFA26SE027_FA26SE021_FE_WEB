# Gói hội viên do Hiệp hội bán

`POST .../package-subscriptions/{subscriptionId}/reconcile` takes no body and returns the same
purchase view. Owner authorization and current Billing PAID/VOID evidence are required. It
recovers missed payment or cancellation events; source/invoice/company/tenant correlation is rechecked.

BO cancellation: `POST /api/companies/{companyId}/memberships/{membershipId}/package-subscriptions/{subscriptionId}/cancel`
with no body (or `{}`) returns `{subscription,packageVersion}`. Ownership is checked on the server. Only
PENDING/VOID purchases are eligible; Billing confirms no collected funds and closes checkout links
before the source becomes VOID. A paid purchase cannot use this action. Failures preserve the source
and retry uses the same purchase/invoice. Voiding an initial unpaid purchase clears its current
membership invoice reference so another package can be selected; paid active terms are preserved.

Đối chiếu trực tiếp controller, DTO và service Company & Membership ngày 2026-10-15.
Mọi đường dẫn dưới đây đi qua Gateway với prefix `/company-membership`.

## Luồng

### Đồng bộ Business với luồng AA — 28/10/2026

Base: `/api/companies/{companyId}/memberships/{membershipId}/package-subscriptions`, prefix Gateway `/company-membership`.
Owner đúng Company được dùng: GET `/renewal-preview`; POST `/renew` với `{expectedPackageVersionId,expectedSubscriptionId,clientRequestId}`;
POST `/change-plan` với `{packageVersionId,clientRequestId,acceptRemainingTimeLoss:true}`;
Preview trả `{subscriptionId,currentConfiguration,renewalConfiguration,startsAt,endsAt,priceChanged,benefitsChanged}`.
Gia hạn cùng gói nối tiếp kỳ hiện tại; đổi gói kết thúc sớm kỳ cũ sau xác nhận thanh toán và bắt đầu chu kỳ đầy đủ.
Kỳ trả trước tự bắt đầu khi kỳ hiện tại hết hạn.
Các kỳ trả trước được xếp nối tiếp và giữ đủ thời lượng.
Subscription thêm `operation: PURCHASE|RENEW|CHANGE_PLAN`, `replacedAt?`; summary thêm `currentTermStartsAt,currentTermEndsAt`.
Hạn thanh toán yêu cầu mới Business–AA và AA–SA: **1 ngày**; hóa đơn/yêu cầu cũ giữ hạn đã phát hành.
Kết quả mua thêm `warnings[]: {fieldName,name,used,targetLimit}`. Chỉ cảnh báo số bài B2B đang mở vượt gói mới; bài đang mở giữ nguyên, lượt theo tháng tính lại từ đầu.
`reconcile` đối soát cả PAID và VOID từ Billing hiện tại.

BO nộp hồ sơ doanh nghiệp → SA duyệt → Company ACTIVE → BO gửi yêu cầu gia nhập dùng hồ sơ đã duyệt → AA chấp nhận → Membership `PENDING_FEE` chưa có gói/hóa đơn → BO chọn phiên bản gói → Billing tạo hóa đơn riêng → sự kiện PAID đã xác minh → Membership ACTIVE trong kỳ tháng/năm.
Một doanh nghiệp có thể có Membership độc lập tại nhiều Tenant. Một cặp Company–Tenant chỉ có một Membership.
Phê duyệt chỉ gửi `{version}`; không gửi approvedPackageId hoặc membershipFeeDueAt.

## Catalog (Web AA; Mobile không có màn quản trị)

`/api/association/tenants/{tenantId}/membership-packages`

- GET collection: query `status?,page=1,pageSize=20`; `{items,page,pageSize,total}`.
- GET `/{packageId}`: một MembershipPackage.
- POST collection (201) / PUT `/{packageId}` (200): `{code,name,description?,price,billingCycle,aiQuestionsPerMonth?,connectionRequestsPerMonth?,meetingRequestsPerMonth?,maxOpenBusinessNeeds?}`.
- POST `/{packageId}/activate` và `/deactivate`: không có body nghiệp vụ.

Chu kỳ MONTHLY/YEARLY không đổi sau khi đã cấu hình; sửa giá/tên/mô tả/quyền lợi tạo phiên bản mới. Catalog trả `packageId,tenantId,code,name,description,price,billingCycle,aiQuestionsPerMonth,connectionRequestsPerMonth,meetingRequestsPerMonth,maxOpenBusinessNeeds,currentVersion,currentVersionId,status,createdAt,updatedAt`.
Giá và quyền lợi nằm trong gói, không chỉnh phí ở ChargeRule riêng. Mô tả gói chỉ dùng `description`; đã bỏ trường văn bản `benefits`. Bốn hạn mức thuộc phiên bản gói; 0 tắt, null là không giới hạn, số câu hỏi AI bắt buộc nhập, không tự tạo permission IAM.
Gói INACTIVE không được mua mới nhưng kỳ đã thanh toán vẫn có hiệu lực đến hết hạn.

## Mua gói (Web và Mobile BO sở hữu đúng Company)

`/api/companies/{companyId}/memberships/{membershipId}/package-subscriptions`

- GET: mảng `{subscription,packageVersion}`.
- POST: `{packageVersionId,clientRequestId}`; không gửi giá/chu kỳ/status/invoiceId.
- POST `/{subscriptionId}/billing-invoice/retry`: thử cấp hóa đơn cho yêu cầu đã tồn tại.
- Hai POST trả `{purchase:{subscription,packageVersion},invoiceProvisioningStatus}`.

Subscription: `subscriptionId,membershipId,packageVersionId,clientRequestId,billingInvoiceId?,status,dueAt,startsAt?,endsAt?,createdAt`.
PackageVersion: `packageVersionId,packageId,version,name,description?,aiQuestionsPerMonth,connectionRequestsPerMonth,meetingRequestsPerMonth,maxOpenBusinessNeeds,price,billingCycle,createdAt`.
PROVISIONED nghĩa là đã có hóa đơn, không có nghĩa đã thanh toán. Lỗi Billing giữ yêu cầu PENDING để thử lại cùng subscription, không tạo yêu cầu mới.
Một Membership chỉ có một yêu cầu PENDING hoặc kỳ trả trước chờ áp dụng. Gia hạn tạo hóa đơn riêng và nối tiếp kỳ hiện tại. Đổi gói áp dụng ngay sau xác nhận thanh toán, với xác nhận kết thúc sớm kỳ cũ. Khi kỳ hội viên hết hạn, không giữ quyền ACTIVE vì một kỳ mới chưa thanh toán.
Payment đọc hóa đơn của subscription PENDING trước hóa đơn của kỳ cũ. Mọi ACTIVE/PAID vẫn do Backend xác nhận.

## Đã bỏ

Trang/route hạng hội viên, editor quyền lợi riêng, API yêu cầu UPGRADE/DOWNGRADE cũ và lựa chọn gói lúc tạo hồ sơ. Luồng đổi gói hiện tại dùng `change-plan` sau thanh toán; không qua yêu cầu duyệt trung gian. Lịch sử cũ được giữ trong MembershipHistory.
Community audience dùng MEMBERSHIP_PACKAGE; Voting dùng membershipPackageIds; B2B dùng packageId; Insights dimension dùng PACKAGE.

## Database

Company dùng MembershipPackage, MembershipPackageVersion và MembershipPackageSubscription. Migration RemoveLegacyMembershipDossier bỏ 5 bảng hồ sơ/benefit cũ và 3 cột chọn gói trước khi mua. Không thay dữ liệu hóa đơn hoặc kỳ đã mua.
Migration tương thích tại Community/B2B/Insights; không đổi IAM/Notification hoặc schema Billing để mua gói.

## Hồ sơ SA duyệt và yêu cầu gia nhập

GET yêu cầu gia nhập trả thêm `approvedBusinessRegistration`: `registrationId,status,reviewedAt,documents[]`; mỗi document chỉ có `documentId,documentType,fileName,contentType,uploadedAt`, không có objectKey/checksum. BO đúng Company được xem; AA đúng Tenant chỉ được xem hồ sơ/tải tài liệu sau khi yêu cầu đã gửi, không xem DRAFT.

Hai GET download mới, cùng prefix Gateway `/company-membership`:
- `/api/membership-applications/{id}/approved-business-documents/{documentId}/download`
- `/api/association/tenants/{tenantId}/membership-applications/{id}/approved-business-documents/{documentId}/view`

Backend yêu cầu Company ACTIVE và BusinessRegistration APPROVED khi tạo/gửi/chấp nhận gia nhập.
MembershipOptions trả `{packages,authoritativeFeeStatus,tenantValidationStatus}`. ApplicationCreateInput chỉ có `{tenantId}`.
MembershipApplicationView trả `{application,company,approvedBusinessRegistration}`; không còn requestedPackage, requirements, documents hoặc informationRequests.
Từ 13/12/2026 yêu cầu gia nhập không còn bản nháp: POST `/api/companies/{companyId}/membership-applications` tạo yêu cầu SUBMITTED ngay, kèm `expiresAt` = hết ngày thứ 30 (giờ Việt Nam); đã bỏ POST `/api/membership-applications/{id}/submit`. Quá hạn mà hiệp hội chưa xét thì yêu cầu đọc là EXPIRED, duyệt/từ chối/rút trả 409 `APPLICATION_EXPIRED`, doanh nghiệp được gửi yêu cầu mới. Không có membership resubmit hoặc NEED_MORE_INFO.
Đã gỡ GET requirements/documents/information-requests và download tài liệu gia nhập cũ. Business giữ tải hồ sơ của mình; AA dùng xem trực tiếp `/view`, không có thao tác tải xuống.
Đã gỡ AA POST `/api/association/tenants/{tenantId}/memberships/{id}/billing-invoice/retry`. BO thử lại hóa đơn theo package-subscription như trên.
Vòng đời hội viên dùng thao tác rời, tạm ngưng, khôi phục hoặc chấm dứt trực tiếp; xem membership-lifecycle.md.
Từ chối gia nhập vẫn cần lý do; không đổi kết quả SA duyệt Company. Không sửa hồ sơ SA hoặc requirement chứng nhận đăng ký kinh doanh.

## Vòng đời hội viên (2026-10-16)

Business tự xác nhận rời; AA tạm ngưng/khôi phục/chấm dứt tại chi tiết hội viên. Không còn khu vực hoặc API yêu cầu hội viên. Xem membership-lifecycle.md.

## Display identities (2026-10-13)

- Authorized AA/owner membership list/detail GET responses retain all existing fields and add nullable `companyName`, `packageName`.
- AA membership-application list GET adds nullable `companyName`.
- Membership invitation list/detail GET retains `{ invitation, effectiveStatus }` and adds nullable `companyName` at the envelope level.
- Names are read projections, not IDs for mutation, price snapshots or authorization evidence. Missing/deleted references remain null.
- Platform's authenticated ACTIVE association colors GET adds nullable `displayName`; its existing ACTIVE-only visibility is unchanged.
- IAM assignment list GET adds `accountName`, `roleName`, `revokedByAccountName`; staff invitation list/detail GET adds `roleName`.
- B2B association sent invitations GET adds `companyName`, `opportunityTitle`; authorized introduction GET/list adds `fromCompanyName`, `toCompanyName`. Hidden opportunity titles are not added to owner invitation history.
- Web displays names and retains IDs for requests/links. Inaccessible or missing display references show an unnamed state, never a shortened UUID.

B2B authorized connection history, conversation messages and meeting participants also add nullable display names from existing Company-scoped active business cards (`changedByAccountName`, `senderName`, `accountName` / `companyName`). No IAM account-directory privileges are added.

Quy ước và API hạn mức 23/10/2026: xem [hợp đồng hạn mức](membership-benefits-knowledge.md). Không còn API danh mục SA. Payload cũ bị từ chối, không được dùng để ghi gói sau nâng cấp.

## Lời mời hội viên không đề xuất gói (24/10/2026)

- AA tạo lời mời với `{clientRequestId?,companyId,expiresAt?}`; không nhận `proposedPackageId`. Hạn phản hồi tối đa cuối ngày thứ 30 (giờ Việt Nam), bỏ trống thì nhận đúng mốc này; vượt trả `INVITATION_EXPIRY_TOO_LONG` (400). Mọi lời mời đều có hạn. Trường cũ được BE từ chối như thuộc tính không hỗ trợ.
- GET giữ `{invitation,effectiveStatus,companyName}`; không trả ID/tên gói đề xuất. Không truy vấn gói khi tạo/hiển thị lời mời. Web bỏ ô/cột/nhãn này; Mobile Business bỏ phần hiển thị tương ứng.
- Nhận lời mời chỉ tạo hồ sơ gia nhập SUBMITTED. Sau khi AA duyệt, doanh nghiệp tự chọn gói đang bán và thanh toán; không tự mua gói, không kế thừa một gói từ lời mời.
- Migration public Company `20261024181000_RemoveInvitationPackage` và association `20261024181010_RemoveInvitationPackage` bỏ `MembershipInvitation.proposed_package_id`, FK và index liên quan. Áp cho public/các schema hiệp hội hiện có; schema tạo mới cũng dùng hợp đồng mới. Lịch sử/trạng thái/ID/hạn phản hồi lời mời giữ nguyên. Down phục hồi cột nullable, không phục hồi gói từng được đề xuất.
