import { useContext, type MutableRefObject } from 'react';
import { UNSAFE_DataRouterContext, useBeforeUnload, useBlocker } from 'react-router';
import { ConfirmDialog } from './ConfirmDialog';

interface GuardProps {
  dirty: boolean;
  description: string;
  /** Set as soon as a save succeeds, so the page can move on before it renders again. */
  saved?: MutableRefObject<boolean>;
}

/** Asks before leaving a page (another page, reload, closing the browser tab) with unsaved edits. */
export function UnsavedChangesGuard(props: GuardProps) {
  const { dirty, saved } = props;
  const router = useContext(UNSAFE_DataRouterContext);
  useBeforeUnload((event) => {
    if (dirty && !saved?.current) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  return router ? <NavigationGuard {...props} /> : null;
}

function NavigationGuard({ dirty, description, saved }: GuardProps) {
  // Another tab or filter of the same page keeps the edits, so only a different page asks.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !saved?.current && currentLocation.pathname !== nextLocation.pathname,
  );
  return (
    <div className="contents" onSubmit={(event) => event.stopPropagation()}>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Rời trang khi chưa lưu?"
        description={description}
        confirmLabel="Bỏ thay đổi"
        confirmVariant="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </div>
  );
}
