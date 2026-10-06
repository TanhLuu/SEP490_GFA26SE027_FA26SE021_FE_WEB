import { Link } from 'react-router';
import { StatusPanel, TEXT_LINK_CLASS } from '@/shared/ui';

export function NotFoundPage() {
  return (
    <StatusPanel
      eyebrow="404"
      title="Không tìm thấy trang"
      description="Đường dẫn không tồn tại hoặc đã được thay đổi."
      actions={
        <Link to="/" className={TEXT_LINK_CLASS}>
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
        title="Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau."
        actions={
          <a href="/" className={TEXT_LINK_CLASS}>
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
      title={title}
      description="Các chức năng của khu vực này sẽ được bổ sung trong các bản cập nhật tiếp theo."
    />
  );
}
