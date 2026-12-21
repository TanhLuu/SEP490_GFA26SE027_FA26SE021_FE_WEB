import { isRouteErrorResponse, Link, useNavigate, useRouteError } from 'react-router';
import { Button, buttonClassName, ErrorScreen } from '@/shared/ui';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';

/**
 * Unknown address. Inside a workspace it centres in the content column and leads back to that workspace; outside one
 * it fills the page.
 */
export function NotFoundPage({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate();
  return (
    <ErrorScreen
      variant={standalone ? 'page' : 'area'}
      code="404"
      icon="compass"
      title="Không tìm thấy trang"
      description="Đường dẫn không tồn tại, đã được đổi hoặc bạn đã mở một liên kết cũ."
      actions={
        <>
          <Button variant="outline" onClick={() => void navigate(-1)}>
            Quay lại
          </Button>
          <Link to={APP_ENTRY_PATH} className={buttonClassName('primary')}>
            Về trang làm việc
          </Link>
        </>
      }
    />
  );
}

/** The signed-in account is in another area than the page it opened. */
export function ForbiddenPage() {
  const navigate = useNavigate();
  return (
    <div className="sa-theme admin-console">
      <ErrorScreen
        code="403"
        icon="lock"
        title="Bạn không có quyền truy cập trang này"
        description="Trang thuộc khu vực của vai trò khác. Quyền truy cập do quản trị viên cấp, không tự mở theo đường dẫn."
        actions={
          <>
            <Button variant="outline" onClick={() => void navigate(-1)}>
              Quay lại
            </Button>
            <Button onClick={() => void navigate(APP_ENTRY_PATH, { replace: true })}>
              Về khu vực của tôi
            </Button>
          </>
        }
        hint="Nếu bạn cần quyền này, hãy liên hệ quản trị viên của hiệp hội hoặc nền tảng."
      />
    </div>
  );
}

/** Router-level fallback for unexpected render/route errors. Never shows error details. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage standalone />;
  return (
    <ErrorScreen
      code="500"
      icon="shield"
      title="Đã xảy ra lỗi ngoài dự kiến"
      description="Trang gặp sự cố khi hiển thị. Dữ liệu của bạn không bị ảnh hưởng; hãy tải lại trang hoặc quay lại sau ít phút."
      actions={
        <>
          <a href="/" className={buttonClassName('outline')}>
            Về trang chính
          </a>
          <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        </>
      }
    />
  );
}
