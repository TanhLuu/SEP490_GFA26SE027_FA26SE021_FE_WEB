import type { ReactNode } from 'react';
import { Link } from 'react-router';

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
  return (
    <header className="page-header flex flex-col gap-3">
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav className="page-header-breadcrumbs" aria-label="Đường dẫn">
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
      <div className="page-header-content flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="page-header-title flex flex-wrap items-center gap-3">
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
  );
}
