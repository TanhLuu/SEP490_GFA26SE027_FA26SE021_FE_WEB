import { useContext, type ReactNode } from 'react';
import { PageTitleShownContext } from './pageTitleContext';
import { PageActionBar } from './PageActionBar';

export interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Status badge or similar shown next to the title. */
  meta?: ReactNode;
  actions?: ReactNode;
}

/** Title block of a page that belongs to the menu; a record page uses DetailHeader. */
export function PageHeader({ title, description, meta, actions }: PageHeaderProps) {
  const titleShown = useContext(PageTitleShownContext);
  if (titleShown)
    return actions ? (
      <PageActionBar>
        <header className="page-header flex flex-wrap items-center justify-end gap-2">
          <h1 className="sr-only">{title}</h1>
          {actions}
        </header>
      </PageActionBar>
    ) : (
      <h1 className="page-header-empty sr-only">{title}</h1>
    );
  return (
    <PageActionBar>
      <header className="page-header flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-h2 text-balance break-words text-fg">{title}</h1>
              {meta}
            </div>
            {description ? (
              <div className="page-header-description mt-1 max-w-3xl text-body text-fg-secondary">
                {description}
              </div>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
        </div>
      </header>
    </PageActionBar>
  );
}
