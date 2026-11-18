import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const BarContext = createContext<{
  target: HTMLDivElement | null;
  setTarget: (target: HTMLDivElement | null) => void;
} | null>(null);
const InsideBarContext = createContext(false);

/** Administration headings live below the shell header, outside the scrolling content. */
export function PageActionBarScope({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({ target, setTarget }), [target]);
  return <BarContext value={enabled ? value : null}>{children}</BarContext>;
}

export function PageActionBarOutlet() {
  const scope = useContext(BarContext);
  const register = scope?.setTarget;
  const attach = useCallback((element: HTMLDivElement | null) => register?.(element), [register]);
  return scope ? (
    <div ref={attach} className="page-action-bar-outlet relative z-20 w-full shrink-0" />
  ) : null;
}

/** Keep page state and callbacks with the caller while the shell owns the bar's geometry. */
export function PageActionBar({ children }: { children: ReactNode }) {
  const scope = useContext(BarContext);
  const insideBar = useContext(InsideBarContext);
  if (!scope || insideBar) return children;
  if (!scope.target) return null;
  return createPortal(
    <InsideBarContext value={true}>
      <div className="page-action-bar w-full min-w-0 border-b border-border px-4 py-4 md:px-8">
        {children}
      </div>
    </InsideBarContext>,
    scope.target,
  );
}
