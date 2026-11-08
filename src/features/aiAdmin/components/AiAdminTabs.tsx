import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { AI_TABS, type AiTab } from '../model/aiTabs';

/** Each tab is its own route, so the tabs are links. */
export function AiAdminTabs({ active }: { active: AiTab }) {
  return (
    <div className="flex border-b border-border gap-2" role="tablist">
      {(Object.keys(AI_TABS) as AiTab[]).map((id) => (
        <Link
          key={id}
          id={`ai-tab-${id}`}
          to={AI_TABS[id].to}
          role="tab"
          aria-selected={active === id}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
            active === id
              ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
              : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
          }`}
        >
          <Icon name={AI_TABS[id].icon} className="h-4 w-4" />
          <span>{AI_TABS[id].label}</span>
        </Link>
      ))}
    </div>
  );
}
