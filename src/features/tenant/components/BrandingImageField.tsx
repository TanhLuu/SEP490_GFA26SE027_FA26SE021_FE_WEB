import { useRef, type ChangeEvent } from 'react';
import { Button } from '@/shared/ui';
import { BrandImage } from '@/shared/ui/BrandImage';

export function BrandingImageField({
  favicon,
  url,
  disabled,
  pending,
  onUpload,
  onDelete,
  onInvalid,
}: {
  favicon: boolean;
  url: string | null;
  disabled: boolean;
  pending: boolean;
  onUpload: (file: File) => void;
  onDelete: () => void;
  onInvalid: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const label = favicon ? 'Biểu tượng trang' : 'Logo';
  const maximum = favicon ? 512 * 1024 : 2 * 1024 * 1024;
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size === 0 || file.size > maximum) {
      onInvalid(
        favicon
          ? 'Biểu tượng trang tối đa 512 KB và không được là tệp trống.'
          : 'Logo tối đa 2 MB và không được là tệp trống.',
      );
      return;
    }
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const png =
      bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b);
    const ico =
      bytes.length >= 6 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0;
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp =
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    if (!(png || (favicon ? ico : jpeg || webp))) {
      onInvalid(
        favicon
          ? 'Chọn ảnh PNG hoặc ICO. Không hỗ trợ SVG.'
          : 'Chọn ảnh PNG, JPEG hoặc WebP. Không hỗ trợ SVG.',
      );
      return;
    }
    onUpload(file);
  }
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <h3 className="text-body font-semibold text-fg">{label}</h3>
      <div className="flex h-28 items-center justify-center rounded-lg border border-border bg-subtle p-3">
        <BrandImage
          src={url}
          authenticated
          alt={label}
          className="max-h-full max-w-full object-contain"
          fallback={
            <span className="text-caption text-fg-muted">
              {url ? 'Chưa tải được ảnh' : 'Chưa có ảnh'}
            </span>
          }
        />
      </div>
      <p className="text-caption text-fg-muted">
        {favicon
          ? 'Ảnh nhỏ hiện trên thẻ trình duyệt. PNG hoặc ICO, tối đa 512 KB.'
          : 'PNG, JPEG hoặc WebP, tối đa 2 MB.'}
      </p>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Tải ${label}`}
        accept={
          favicon
            ? 'image/png,image/x-icon,image/vnd.microsoft.icon,.ico'
            : 'image/png,image/jpeg,image/webp'
        }
        disabled={disabled}
        onChange={(event) =>
          void select(event).catch(() => onInvalid('Không thể đọc tệp ảnh. Vui lòng chọn lại.'))
        }
      />
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          loading={pending}
          onClick={() => input.current?.click()}
        >
          {url ? 'Đổi ảnh' : 'Tải lên'}
        </Button>
        {url ? (
          <Button type="button" variant="danger" disabled={disabled} onClick={onDelete}>
            Xóa
          </Button>
        ) : null}
      </div>
    </section>
  );
}
