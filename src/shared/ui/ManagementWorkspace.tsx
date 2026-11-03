import type { ReactNode } from 'react';
import { useInRouterContext, useLocation } from 'react-router';
import { Icon, type IconName } from './Icon';

export interface ManagementWorkspaceProps {
  /** Optional styling hook; requests, authorization and page state stay with callers. */
  className?: string;
  category: string;
  icon?: IconName;
  header: ReactNode;
  back?: ReactNode;
  summary?: ReactNode;
  feedback?: ReactNode;
  toolbar?: ReactNode;
  toolbarLabel?: string;
  aside?: ReactNode;
  contextFirstOnMobile?: boolean;
  children: ReactNode;
  dialogs?: ReactNode;
}

/** Presentation slots only: callers retain requests, permissions, forms and action handlers. */
export function ManagementWorkspace(props: ManagementWorkspaceProps) {
  const routed = useInRouterContext();
  return routed ? <RoutedWorkspace {...props} /> : <WorkspaceContent {...props} />;
}

function RoutedWorkspace(props: ManagementWorkspaceProps) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');
  return <WorkspaceContent {...props} compact={isAdminRoute} hideCategory={isAdminRoute} />;
}

function WorkspaceContent({
  className,
  category,
  icon = 'platform',
  header,
  back,
  summary,
  feedback,
  toolbar,
  toolbarLabel = 'Tìm kiếm & bộ lọc',
  aside,
  contextFirstOnMobile = false,
  children,
  dialogs,
  compact = true,
  hideCategory = false,
}: ManagementWorkspaceProps & { compact?: boolean; hideCategory?: boolean }) {
  if (!compact)
    return (
      <div className={`space-y-6${className ? ` ${className}` : ''}`}>
        {back}
        {header}
        {feedback}
        {summary}
        {toolbar}
        {children}
        {dialogs}
      </div>
    );
  return (
    <div className={`management-workspace${className ? ` ${className}` : ''}`}>
      <div className="management-page-heading">
        {back ? <div className="management-back">{back}</div> : null}
        {!hideCategory ? (
          <p className="management-category">
            <Icon name={icon} className="h-3.5 w-3.5" />
            {category}
          </p>
        ) : null}
        {header}
      </div>
      {feedback ? (
        <div className="management-feedback" aria-live="polite">
          {feedback}
        </div>
      ) : null}
      {summary ? <div className="management-summary">{summary}</div> : null}
      <div
        className={
          aside
            ? `management-columns${contextFirstOnMobile ? ' management-context-first' : ''}`
            : 'management-content'
        }
      >
        <div className="management-content">
          {toolbar ? (
            <section className="management-toolbar" aria-label={toolbarLabel}>
              <p className="management-toolbar-label">{toolbarLabel}</p>
              {toolbar}
            </section>
          ) : null}
          {children}
        </div>
        {aside ? <aside className="management-context">{aside}</aside> : null}
      </div>
      {dialogs}
    </div>
  );
}

export function ManagementSection({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="management-section">
      <div className="management-section-heading">
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className="management-content">{children}</div>
    </section>
  );
}

export function ManagementGuide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="management-guide">
      <div className="flex items-center gap-2">
        <Icon name="help" className="h-4 w-4 text-primary" />
        <h2>{title}</h2>
      </div>
      <div className="mt-2 text-body leading-relaxed text-fg-secondary">{children}</div>
    </section>
  );
}

export function ManagementFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="management-form-section">
      <div className="management-form-section-heading">
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="management-form-fields">{children}</div>
    </section>
  );
}
