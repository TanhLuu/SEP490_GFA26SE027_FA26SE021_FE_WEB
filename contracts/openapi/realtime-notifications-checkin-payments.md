# Realtime, thông báo, điểm danh QR tại sự kiện, phí sự kiện và cổng thanh toán

## Callback dành cho Mobile (08/12/2026)

- Mobile tạo payment intent với `returnToMobile: true`; Billing giữ origin đã được cấu hình/cho phép, đổi đường dẫn callback thành `/payment/mobile/return` và `/payment/mobile/cancel`, kèm `paymentIntentId`. Web checkout mặc định không đổi. Các liên kết PayOS đã tạo giữ callback cũ.
- Hai route Mobile là trang công khai `noindex`, không cần phiên Web, không gọi API và không tự công bố thanh toán thành công. Android App Links sẽ đưa về app khi OS đã xác minh domain; trang Web thử mở đúng package một lần khi người dùng nhìn vào trang (chỉ trên Android) và có nút mở làm dự phòng. Không truyền trạng thái thanh toán hoặc URL điều hướng tùy ý vào intent.
- Nginx phục vụ `/.well-known/assetlinks.json` đúng JSON, không fallback HTML/redirect/auth. Package `vn.bizconnect.bizconnect_mobile`; fingerprint SHA-256 lấy từ chứng thư ký APK phát hành `mobile-92`. Khi đổi khóa ký phải cập nhật danh sách fingerprint. Cần triển khai Web + Billing và cài APK mới để kiểm tra trên thiết bị thật.

Đối chiếu trực tiếp controller, hub và service Backend ngày 2026-10-13. Không dùng FCM: thông báo đến qua SignalR khi ứng dụng đang mở, HTTP polling là đường dự phòng.

## Realtime hub (SignalR qua Gateway, chỉ WebSocket)

| Hub              | Đường dẫn Gateway                   | Sự kiện                                                            | Đăng ký nhóm                                                                                                      |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Chat B2B / gợi ý | `/b2b-networking/hubs/b2b-messages` | `MessageSent {conversationId,messageId}`, `RecommendationsUpdated` | `Subscribe(conversationId)` / `Unsubscribe`, `SubscribeRecommendations(companyId)` / `UnsubscribeRecommendations` |
| Thông báo        | `/notification/hubs/notifications`  | `NotificationCreated {notificationId,createdAt}`                   | Không cần: server tự đưa kết nối vào nhóm của tài khoản                                                           |

- Client bỏ qua negotiate (`skipNegotiation`, transport WebSockets); access token đi trong query `access_token`.
- Sự kiện chỉ mang metadata, không có tiêu đề hay nội dung: client đọc lại dữ liệu qua REST. Khi mất kết nối, bật lại polling và đọc lại ngay khi kết nối lại.
- `Subscribe` và `SubscribeRecommendations` trả `true` khi đã vào nhóm, `false` khi chưa vào được (không đủ quyền hoặc dịch vụ liên quan đang gián đoạn). Khi `false`, client giữ polling và gọi lại sau.

## Thông báo trong ứng dụng (mọi vai trò đã đăng nhập)

`/notification/api/notifications/me` (tài khoản lấy từ phiên, không bao giờ từ URL)

- GET: query `unreadOnly?,page=1,pageSize=20` → `{items,page,pageSize,total,unreadCount}`; item `{notificationId,topicCode,tenantId,title,body,objectType,objectId,createdAt,readAt}`.
- GET `/unread-count` → `{unreadCount}`.
- POST `/{notificationId}/read` → 204 (idempotent). POST `/read-all` → `{updated}`.
- GET trả thêm `asOf` (UTC, mốc server). DELETE `?before=<asOf>` → `{deleted}`: xóa cứng hộp thư của tài khoản đăng nhập qua mọi trang, gồm đã đọc/chưa đọc, tại hoặc trước mốc này. Lặp lại cùng mốc không xóa thông báo mới hơn. Thiếu mốc hoặc mốc tương lai: 400 `INVALID_NOTIFICATION_DELETE_BEFORE`.
- Xóa bản ghi người nhận và dữ liệu gửi liên quan; giữ nội dung dùng chung khi người khác còn nhận. Khi hết người nhận, xóa nội dung gốc và chỉ giữ khóa sự kiện kỹ thuật, không có nội dung/tài khoản, để chống tạo lại khi producer gửi trùng. Không xóa email nghiệp vụ hoặc dữ liệu nguồn.
- Sau xóa, SignalR gửi `NotificationInboxChanged {}` tới đúng nhóm tài khoản; client đọc lại danh sách và badge. Push đã được chuyển tới Android trước đó không thể thu hồi bằng API hộp thư này.
- Điều hướng theo `objectType`: `MEMBERSHIP` → chi tiết hội viên, `MEMBERSHIP_APPLICATION` → hồ sơ gia nhập, `EVENT` → sự kiện. Chủ đề hiện có: quyết định gia nhập, kích hoạt/sắp hết hạn (7 và 1 ngày)/hết hạn gói hội viên, sự kiện mới được công bố.

## Điểm danh: hội viên quét QR của sự kiện

`/community-event/api/tenants/{tenantId}/events/{eventId}`

- GET `/check-in/venue-code` (AA có quyền `COMMUNITY_EVENT_CHECKIN`) → `{code,expiresAt,refreshAfterSeconds}`. Mã đổi mỗi 30 giây; Web chiếu mã và đọc lại sau `refreshAfterSeconds`.
- POST `/check-in/venue` `{code}` (BO có đăng ký CONFIRMED của chính mình) → `{accepted,checkedInAt,duplicate}`. 400 mã sai định dạng, 403 `EVENT_INVALID_VENUE_CODE` khi mã hết hạn/không thuộc sự kiện (403 `EVENT_ROLE_NOT_ALLOWED` nếu không phải chủ doanh nghiệp), 404 chưa đăng ký, 409 ngoài giờ sự kiện hoặc đăng ký chưa đủ điều kiện, 409 khi máy chủ chưa cấu hình `CheckIn:VenueCodeKey`.
- Định dạng mã: `cevq1.{tenantId không gạch}.{eventId không gạch}.{window}.{hmac}`. Mobile kiểm tra mã thuộc đúng sự kiện trước khi gửi; chỉ Backend xác minh chữ ký. Không lưu, ghi log hay hiển thị mã dạng chữ.
- Không có luồng xuất trình QR cá nhân. Các API phát/thu hồi QR cá nhân và quét QR cá nhân đã được gỡ. Web Business chỉ hướng dẫn dùng Mobile và tải lại kết quả điểm danh. Mobile yêu cầu quyền camera khi mở màn quét; từ chối quyền thì hướng dẫn bật lại trong Cài đặt.

## Phí tham dự sự kiện

- AA đặt phí trong Billing: ChargeRule `chargeType=EVENT_FEE`, `sourceRefId=eventId`, `billingCycle=ONE_TIME` qua `/billing-payment/api/billing/charge-rules` (query `iamScopeType=TENANT&iamScopeId={tenantId}`). Phí đang hiệu lực không sửa được: đóng rule cũ (`/{id}/deactivate`) rồi tạo rule mới.
- Sự kiện có thu phí chỉ công bố được khi có đúng một phí đang hiệu lực (Community hỏi Billing qua kênh nội bộ).
- BO đăng ký → `PENDING_PAYMENT` → Community tạo hóa đơn EVENT_FEE trong Billing → `billingInvoiceId` xuất hiện trên đăng ký → BO thanh toán bằng API payment-intent như hóa đơn hội viên (`POST /billing-payment/api/billing/invoices/{invoiceId}/payment-intents {clientRequestId}`, query `iamScopeType=COMPANY&iamScopeId={companyId}`) → khi hóa đơn PAID, Community xác nhận đăng ký (CONFIRMED) trong vòng khoảng một phút.
- `clientRequestId` được lưu trước khi gửi và dùng lại khi thử lại, để không tạo hai lần thanh toán.

## Cổng thanh toán (không hardcode)

- Hệ thống chỉ dùng PayOS (chuyển khoản VietQR). SA bật kênh PayOS để thu phí gói nền tảng. AA cấu hình tài khoản PayOS riêng cho hiệp hội để nhận phí hội viên và sự kiện. Intent đã tạo luôn giữ kênh và tài khoản của nó.
- PayOS: thanh toán chuyển khoản qua VietQR, `payUrl` là trang `*.payos.vn`. Webhook `POST /billing-payment/api/billing/payos/webhook` (PayOS ký HMAC); Backend luôn đọc lại trạng thái từ API PayOS trước khi ghi nhận tiền.

## Quản trị kênh và quay về sau thanh toán (13/10/2026)

- Chỉ SA trên Web gọi `GET /billing-payment/api/admin/billing/payment-channels` → danh sách `PaymentChannelView` (`paymentChannelId,code,providerCode,channelType,displayName,status`).
- `POST /billing-payment/api/admin/billing/payment-channels/{id}/activate` hoặc `/deactivate`: không có body, query `iamScopeType=PLATFORM`. Activate/deactivate bật hoặc tắt kênh PayOS; không đổi thông tin của intent đã tạo.
- SA và AA nhập Client ID, API Key, Checksum Key qua form merchant. Backend mã hóa khóa; API đọc không trả khóa.
- PayOS thêm `paymentIntentId` vào ReturnUrl/CancelUrl. Web có `/payment/return` và `/payment/cancel`; chỉ đọc Billing trong scope IAM hiện tại và refresh trạng thái từ provider. Không coi `success`, `status`, `code` trong URL là bằng chứng đã thanh toán.
- Local callbacks: `http://localhost:5173/payment/return`, `http://localhost:5173/payment/cancel`. HTTP loopback chỉ được phép trong Development; Production dùng HTTPS.
- Mobile vẫn kiểm tra Billing tại màn phí sự kiện/hội viên. Không thêm màn quản trị SA lên Mobile.
- Billing từ chối tạo hóa đơn phí sự kiện bằng 400/422 hoặc hóa đơn đã VOID → Community hủy đăng ký PENDING_PAYMENT, trả chỗ. Lỗi hạ tầng/401/409/503 được retry, không tự hủy. Chỉ PAID mới xác nhận đăng ký.
- Các notice retry giữ nguyên delivery ID và timestamp nguồn; Inbox từ chối cùng ID nhưng payload khác.

## AA cấu hình tài khoản PayOS riêng (13/10/2026)

- Web: Hiệp hội → Cấu hình nhận tiền → Thiết lập tài khoản PayOS → Lưu → Kích hoạt → Dùng để nhận thanh toán mới.
- `GET /billing-payment/api/billing/payment-channels/available?tenantId={tenantId}&iamScopeType=TENANT&iamScopeId={tenantId}` trả danh sách `PaymentChannelView` cho AA của đúng hiệp hội. Không dựa vào kênh SA đang chọn. Field `status` ở catalog là trạng thái lựa chọn nền tảng; không phải trạng thái cấu hình nhận tiền của AA.
- POST tạo `tenant-payment-configurations` gửi `paymentChannelId` do AA chọn. Channel của cấu hình đã lưu luôn là PayOS; mỗi hiệp hội dùng thông tin merchant của mình.
- Activate/default/deactivate vẫn dùng API hiện có. Chọn default bỏ default cũ của cùng tenant trên tất cả provider, không sửa cấu hình tenant khác. Giao dịch đã tạo giữ channel và cấu hình snapshot ban đầu.
- Mỗi hiệp hội dùng tài khoản PayOS của mình, với một cấu hình ACTIVE + isDefault để định tuyến thanh toán mới. Business thanh toán vào cấu hình này.
- Phí `MEMBERSHIP_FEE`/`EVENT_FEE` lấy merchant mặc định của tenant nhận tiền. Phí `PLATFORM_SUBSCRIPTION` vẫn lấy kênh và merchant nền tảng. Không lấy credential nền tảng để thay thế merchant hiệp hội bị thiếu.
- Nếu dữ liệu cũ có nhiều cấu hình ACTIVE + isDefault ở một tenant, trả `TENANT_PAYMENT_SELECTION_AMBIGUOUS`; AA chọn lại một default để giải quyết. Không tự chọn ngẫu nhiên hay tự sửa dữ liệu khi đọc.
- UI gửi khóa mới khi lưu merchant; Backend mã hóa và không trả lại khóa. AA không được sửa cấu hình của tenant khác hoặc kênh nền tảng.
- Đợt thay đổi này không thêm bảng/cột, không migration, không cập nhật dữ liệu local tự động. Mobile giữ nguyên API thanh toán; Billing tự định tuyến theo hiệp hội nhận tiền.

## Các lần thanh toán của hóa đơn (chỉ đọc)

`GET /billing-payment/api/billing/invoices/{invoiceId}/payment-attempts` → `[{paymentIntentId,amount,status,provider,providerReference,createdAt,updatedAt,paidAt}]`, mới nhất trước, kể cả lần CANCELLED/FAILED/EXPIRED.

- Quyền như đọc hóa đơn: SA (`iamScopeType=PLATFORM`), AA của hiệp hội (`iamScopeType=TENANT&iamScopeId=…`), bên thanh toán (doanh nghiệp hoặc hiệp hội trả gói). Khác: 403 `PAYMENT_SCOPE_FORBIDDEN`; hóa đơn không tồn tại: 404.
- Web hiển thị ở mục "Các lần thanh toán" trong chi tiết hóa đơn: SA `/admin/finance/invoices/{id}`, AA `/association/billing/invoices/{id}`. Danh sách hóa đơn AA lọc `payerType=COMPANY` (hội phí và phí sự kiện).

