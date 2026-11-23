import { useCallback, useContext, type MutableRefObject } from 'react';
import { UNSAFE_DataRouterContext, useBeforeUnload, useBlocker } from 'react-router';
import { ConfirmDialog } from '@/shared/ui';

export function ArticleUnsavedGuard({
  dirty,
  saved,
}: {
  dirty: boolean;
  saved: MutableRefObject<boolean>;
}) {
  const router = useContext(UNSAFE_DataRouterContext);
  useBeforeUnload(
    useCallback(
      (event) => {
        if (dirty && !saved.current) {
          event.preventDefault();
          event.returnValue = '';
        }
      },
      [dirty, saved],
    ),
  );
  return router ? <NavigationGuard dirty={dirty} saved={saved} /> : null;
}
function NavigationGuard({ dirty, saved }: { dirty: boolean; saved: MutableRefObject<boolean> }) {
  const blocker = useBlocker(() => dirty && !saved.current);
  return (
    <div className="contents" onSubmit={(event) => event.stopPropagation()}>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Rời trang khi chưa lưu?"
        description="Những thay đổi của bài viết chưa được lưu."
        confirmLabel="Bỏ thay đổi"
        confirmVariant="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </div>
  );
}
