import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Groups a TOTP manual key in blocks of four characters for easier reading. */
export function groupManualKey(key: string): string {
  return key.replace(/(.{4})/g, '$1 ').trim();
}

/** The QR image is rendered locally; the TOTP seed is never sent to a third-party service. */
export function useQrDataUrl(uri: string | null): string | null {
  const [state, setState] = useState<{ uri: string; dataUrl: string } | null>(null);
  useEffect(() => {
    if (!uri) return;
    let active = true;
    QRCode.toDataURL(uri, { margin: 1, width: 192, errorCorrectionLevel: 'M' })
      .then((dataUrl) => {
        if (active) setState({ uri, dataUrl });
      })
      .catch(() => {
        // The manual key remains available if the QR image cannot be generated.
      });
    return () => {
      active = false;
    };
  }, [uri]);
  return state && state.uri === uri ? state.dataUrl : null;
}
