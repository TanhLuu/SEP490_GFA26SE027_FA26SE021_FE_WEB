import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { Icon, PageActionBar } from '@/shared/ui';

interface Heading {
  title: string;
  description?: string;
  backTo: string;
  backLabel: string;
}

const EditorContext = createContext<{ heading: Heading; setHasForm: (on: boolean) => void } | null>(
  null,
);

/**
 * Back link, title and (when a form is open) its save buttons, pinned flush to the top of the page area.
 * The administration shell places the bar outside the scroll area, directly below its header.
 */
function EditorBar({ heading, actions }: { heading: Heading; actions?: ReactNode }) {
  return (
    <PageActionBar>
      <header className="flex min-w-0 flex-wrap items-center gap-3">
        <Link
          to={heading.backTo}
          aria-label={`Quay lại ${heading.backLabel}`}
          title={`Quay lại ${heading.backLabel}`}
          className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
        >
          <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[18px] leading-6 font-semibold text-fg">{heading.title}</h1>
          {heading.description ? (
            <p className="truncate text-[13px] text-fg-secondary" title={heading.description}>
              {heading.description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
            {actions}
          </div>
        ) : null}
      </header>
    </PageActionBar>
  );
}

/**
 * A create/edit page. Its form draws the pinned bar with the save buttons; while the form is not
 * shown (loading, or a record that can no longer be edited) the bar shows the title alone.
 */
export function EditorPage({ children, ...heading }: Heading & { children: ReactNode }) {
  const [hasForm, setHasForm] = useState(false);
  const { title, description, backTo, backLabel } = heading;
  const value = useMemo(
    () => ({ heading: { title, description, backTo, backLabel }, setHasForm }),
    [title, description, backTo, backLabel],
  );
  return (
    <EditorContext value={value}>
      <div className="community-editor-page flex w-full flex-col gap-5">
        {hasForm ? null : <EditorBar heading={value.heading} />}
        {children}
      </div>
    </EditorContext>
  );
}

/**
 * The form of an editor page: pinned bar with the buttons, then the content being written on the
 * left and its settings on the right.
 */
export function EditorLayout({
  actions,
  notes,
  main,
  side,
}: {
  actions: ReactNode;
  /** What is still missing, or an error; shown above the settings. */
  notes?: ReactNode;
  main: ReactNode;
  /** Settings column; without it the content takes the whole width. */
  side?: ReactNode;
}) {
  const context = useContext(EditorContext);
  const setHasForm = context?.setHasForm;
  useLayoutEffect(() => {
    setHasForm?.(true);
    return () => setHasForm?.(false);
  }, [setHasForm]);
  return (
    <>
      {context ? (
        <EditorBar heading={context.heading} actions={actions} />
      ) : (
        <div className="flex justify-end gap-2">{actions}</div>
      )}
      {side === undefined && !notes ? (
        <div className="flex min-w-0 flex-col gap-5">{main}</div>
      ) : (
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-5">{main}</div>
        <div className="flex min-w-0 flex-col gap-4">
          {notes ? (
            <section
              aria-label="Lưu ý"
              className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 text-sm"
            >
              {notes}
            </section>
          ) : null}
          {side}
        </div>
      </div>
      )}
    </>
  );
}
