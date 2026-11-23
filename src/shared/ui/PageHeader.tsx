import { useContext, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageTitleShownContext } from './pageTitleContext';
import { PageActionBar } from './PageActionBar';

export interface Breadcrumb {
  label: string;
  to?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Status badge or similar shown next to the title. */
  meta?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: readonly Breadcrumb[];
}

/** Page title block with optional breadcrumbs for nested administrative workflows. */
export function PageHeader({ title, description, meta, actions, breadcrumbs }: PageHeaderProps) {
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
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Đường dẫn">
            <ol className="flex flex-wrap items-center gap-1 text-caption text-fg-secondary">
              {breadcrumbs.map((crumb, index) => (
                <li key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {index > 0 ? <span aria-hidden="true">/</span> : null}
                  {crumb.to ? (
                    <Link to={crumb.to} className="rounded-sm text-primary hover:underline">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{crumb.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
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
