import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { DownloadedFile } from '@/core/api';
import { useOptionalAuth } from '@/core/auth';
import { Icon } from './Icon';
import { getDialogPortalTarget } from './dialogPortal';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
/** CSS width of a page at 100%; the service renders a little wider so zooming in stays sharp. */
const BASE_WIDTH = 900;
const RENDER_WIDTH = 1800;
const clamp = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

/** Loads one page (1-based) as a stamped image; the service reports the page count. */
export type PageLoader = (
  page: number,
  width: number,
  label: string,
  signal: AbortSignal,
) => Promise<DownloadedFile>;

interface LoadedPage {
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

/**
 * View-only document dialog. The services send each page as an image already stamped with the viewer
 * (name, account, address, time), never the original file, so there is nothing to save. While the window loses focus,
 * the page is printed or a screenshot key is pressed, the content is hidden. A browser still cannot stop
 * every screen capture (another device's camera): the stamp is what makes such a copy traceable.
 */
export function ProtectedDocumentViewer({
  name,
  loadPage,
  onClose,
}: {
  name: string;
  loadPage: PageLoader;
  onClose: () => void;
}) {
  const { account } = useOptionalAuth();
  const label = [account?.displayName, account?.email].filter(Boolean).join(' · ');
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [pages, setPages] = useState<Record<number, LoadedPage>>({});
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [hidden, setHidden] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const loadRef = useRef(loadPage);
  useEffect(() => {
    loadRef.current = loadPage;
  }, [loadPage]);

  // ---------- Load page 1 (learns the count), then the others in order ----------
  useEffect(() => {
    const controller = new AbortController();
    const bitmaps: ImageBitmap[] = [];
    const read = async (page: number) => {
      const file = await loadRef.current(page, RENDER_WIDTH, label, controller.signal);
      const bitmap = await createImageBitmap(file.blob);
      bitmaps.push(bitmap);
      if (!controller.signal.aborted)
        setPages((current) => ({
          ...current,
          [page]: { bitmap, width: bitmap.width, height: bitmap.height },
        }));
      return file.pageCount ?? 1;
    };
    (async () => {
      const count = await read(1);
      if (controller.signal.aborted) return;
      setPageCount(count);
      for (let page = 2; page <= count && !controller.signal.aborted; page++) await read(page);
    })().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      bitmaps.forEach((bitmap) => bitmap.close());
    };
  }, [label]);

  // ---------- Fit the page width on first show ----------
  const fitWidth = useCallback(() => {
    const box = scroller.current;
    if (box) setZoom(clamp((box.clientWidth - 64) / BASE_WIDTH));
  }, []);
  useLayoutEffect(() => {
    if (pageCount && !fitted.current) {
      fitted.current = true;
      fitWidth();
    }
  }, [pageCount, fitWidth]);

  // ---------- Zoom with the mouse wheel or a touchpad pinch, keeping the point under the cursor ----------
  // A touchpad two-finger swipe also sends wheel events: those (small, smooth, often sideways) scroll as usual.
  // A mouse wheel moves in coarse notches; a pinch arrives as a wheel event with ctrlKey set.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      const mouseNotch =
        event.deltaMode !== 0 || (event.deltaX === 0 && Math.abs(event.deltaY) >= 80);
      if (!event.ctrlKey && !mouseNotch) return;
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const x = event.clientX - rect.left + box.scrollLeft;
      const y = event.clientY - rect.top + box.scrollTop;
      setZoom((current) => {
        // A pinch reports small deltas: scale by them; a wheel notch is one fixed step.
        const factor =
          event.ctrlKey && !mouseNotch
            ? Math.exp(-event.deltaY / 100)
            : event.deltaY < 0
              ? 1.12
              : 1 / 1.12;
        const next = clamp(current * factor);
        const ratio = next / current;
        requestAnimationFrame(() => {
          box.scrollLeft = x * ratio - (event.clientX - rect.left);
          box.scrollTop = y * ratio - (event.clientY - rect.top);
        });
        return next;
      });
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [pageCount]);

  // ---------- Drag to move around ----------
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  // ---------- Protection: keys, print, focus ----------
  useEffect(() => {
    const blocked = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (
        event.key === 'PrintScreen' ||
        ((event.ctrlKey || event.metaKey) && ['s', 'p', 'c', 'a'].includes(key)) ||
        (event.metaKey && event.shiftKey && ['3', '4', '5', 's'].includes(key))
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'PrintScreen') {
          setHidden(true);
          void navigator.clipboard?.writeText('').catch(() => undefined);
          window.setTimeout(() => setHidden(!document.hasFocus()), 1500);
        }
      }
    };
    const hide = () => setHidden(true);
    const show = () => setHidden(document.visibilityState !== 'visible' || !document.hasFocus());
    window.addEventListener('keydown', blocked, true);
    window.addEventListener('keyup', blocked, true);
    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    window.addEventListener('beforeprint', hide);
    window.addEventListener('afterprint', show);
    document.addEventListener('visibilitychange', show);
    return () => {
      window.removeEventListener('keydown', blocked, true);
      window.removeEventListener('keyup', blocked, true);
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', show);
      window.removeEventListener('beforeprint', hide);
      window.removeEventListener('afterprint', show);
      document.removeEventListener('visibilitychange', show);
    };
  }, [onClose]);

  // Keep the page behind still while the viewer is open.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const step = (factor: number) => setZoom((current) => clamp(current * factor));
  const toolButton =
    'inline-grid size-9 place-items-center rounded-lg text-fg-secondary transition-colors hover:bg-subtle hover:text-fg disabled:opacity-40';

  let body: ReactNode;
  if (failed)
    body = (
      <p className="p-8 text-center text-body text-white">
        Không mở được tài liệu. Kiểm tra quyền truy cập hoặc thử lại.
      </p>
    );
  else if (!pageCount)
    body = (
      <p role="status" className="p-8 text-center text-body text-white">
        Đang mở tài liệu…
      </p>
    );
  else
    body = (
      <div className="flex min-w-max flex-col items-center gap-4 p-8">
        {Array.from({ length: pageCount }, (_, index) => (
          <PageCanvas
            key={index}
            page={pages[index + 1]}
            zoom={zoom}
            ratio={pages[1] ? pages[1].height / pages[1].width : 1.414}
            label={`Trang ${index + 1}`}
          />
        ))}
      </div>
    );

  return createPortal(
    <div
      className="protected-viewer fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onContextMenu={(event) => event.preventDefault()}
    >
      <style>{'@media print { .protected-viewer { display: none !important; } }'}</style>
      <div className="flex h-full max-h-[96vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl bg-surface shadow-overlay">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-title text-fg" title={name}>
              {name}
            </h2>
            <p className="text-caption text-fg-muted">
              {pageCount ? `${pageCount} trang · ` : ''}Chỉ xem: không tải xuống, không in, không
              chụp màn hình.
            </p>
          </div>
          {pageCount ? (
            <div className="flex items-center gap-1 rounded-xl border border-border bg-subtle/40 p-1">
              <button
                type="button"
                className={toolButton}
                aria-label="Thu nhỏ"
                title="Thu nhỏ"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => step(1 / 1.2)}
              >
                <Icon name="minus" className="h-4 w-4" />
              </button>
              <span className="w-14 text-center text-caption font-semibold text-fg tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                className={toolButton}
                aria-label="Phóng to"
                title="Phóng to"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => step(1.2)}
              >
                <Icon name="plus" className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="min-h-9 rounded-lg px-3 text-caption font-semibold text-fg-secondary hover:bg-subtle hover:text-fg"
                onClick={fitWidth}
              >
                Vừa khung
              </button>
              <button
                type="button"
                className="min-h-9 rounded-lg px-3 text-caption font-semibold text-fg-secondary hover:bg-subtle hover:text-fg"
                onClick={() => setZoom(1)}
              >
                100%
              </button>
            </div>
          ) : null}
          <button
            type="button"
            className={toolButton}
            aria-label="Đóng"
            title="Đóng"
            onClick={onClose}
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </header>
        <div className="relative min-h-0 flex-1">
          <div
            ref={scroller}
            className="absolute inset-0 cursor-grab overflow-auto bg-[#3f4347] select-none active:cursor-grabbing"
            onPointerDown={(event) => {
              const box = scroller.current;
              if (!box) return;
              drag.current = {
                x: event.clientX,
                y: event.clientY,
                left: box.scrollLeft,
                top: box.scrollTop,
              };
              box.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const box = scroller.current;
              if (!box || !drag.current) return;
              box.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
              box.scrollTop = drag.current.top - (event.clientY - drag.current.y);
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onDragStart={(event) => event.preventDefault()}
          >
            {body}
          </div>
          {hidden ? (
            <div className="absolute inset-0 grid place-items-center bg-[#3f4347] p-8 text-center text-body text-white">
              Nội dung tạm ẩn khi cửa sổ không được chọn. Bấm vào đây để xem tiếp.
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    getDialogPortalTarget(),
  );
}

/** One page drawn from its stamped image at the current zoom; a grey placeholder until it arrives. */
function PageCanvas({
  page,
  zoom,
  ratio,
  label,
}: {
  page: LoadedPage | undefined;
  zoom: number;
  ratio: number;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target || !page) return;
    target.width = page.width;
    target.height = page.height;
    target.getContext('2d')?.drawImage(page.bitmap, 0, 0);
  }, [page]);
  const width = BASE_WIDTH * zoom;
  const height = page ? (width * page.height) / page.width : width * ratio;
  return page ? (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      className="block bg-white shadow-lg"
      style={{ width, height }}
    />
  ) : (
    <div
      className="grid animate-pulse place-items-center bg-white/80 text-caption text-fg-muted"
      style={{ width, height }}
    >
      {label}…
    </div>
  );
}
