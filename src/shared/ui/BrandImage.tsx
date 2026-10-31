import { useEffect, useState, type ReactNode } from 'react';
import { apiDownload, gatewayUrl } from '@/core/api';

/** Gateway image, with a private blob preview when the source requires Bearer authentication. */
export function BrandImage({
  src,
  alt,
  className,
  fallback = null,
  authenticated = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallback?: ReactNode;
  authenticated?: boolean;
}) {
  return (
    <ImageSource
      key={src ?? ''}
      src={src}
      alt={alt}
      className={className}
      fallback={fallback}
      authenticated={authenticated}
    />
  );
}

function ImageSource({
  src,
  alt,
  className,
  fallback,
  authenticated,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallback: ReactNode;
  authenticated: boolean;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!src || !authenticated) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void apiDownload(src, { authenticated: true, signal: controller.signal })
      .then(({ blob }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, authenticated]);
  const url = authenticated ? blobUrl : src ? gatewayUrl(src) : null;
  if (!url || failed) return fallback;
  return <img src={url} alt={alt} className={className} onError={() => setFailed(true)} />;
}
