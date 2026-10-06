import { Link } from 'react-router';
import { buttonClassName, StatusPanel } from '@/shared/ui';

export function NotFoundPage() {
  return (
    <StatusPanel
      icon="compass"
      eyebrow="404"
      title="Không tìm thấy trang"
      description="Đường dẫn không tồn tại hoặc đã được thay đổi."
      actions={
        <Link to="/" className={buttonClassName('outline')}>
          Về trang chính
        </Link>
      }
    />
  );
}

/** Router-level fallback for unexpected render/route errors. Never shows error details. */
export function RouteErrorPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <StatusPanel
        icon="shield"
        title="Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau."
        actions={
          <a href="/" className={buttonClassName('outline')}>
            Tải lại ứng dụng
          </a>
        }
      />
    </div>
  );
}

/**
 * Minimal home of an application area whose features are delivered in later capabilities.
 * Deliberately data-free: no metrics, names or fake records.
 */
export function AreaHomePlaceholder({ title }: { title: string }) {
  return (
    <StatusPanel
      icon="layout"
      title={title}
      description="Các chức năng của khu vực này sẽ được bổ sung trong các bản cập nhật tiếp theo."
    />
  );
}
