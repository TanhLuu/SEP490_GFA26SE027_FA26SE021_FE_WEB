import { Icon } from '@/shared/ui';
import { PRINCIPLES } from '../model/landingContent';

/** Product principles directly under the hero (statements about the platform, not metrics). */
export function PrinciplesStrip() {
  return (
    <section aria-label="Nguyên tắc sản phẩm" className="border-b border-border bg-surface">
      <ul className="mx-auto grid w-full max-w-6xl grid-cols-1 divide-y divide-border px-4 sm:grid-cols-2 sm:divide-y-0 md:px-6 lg:grid-cols-4 lg:divide-x lg:px-8">
        {PRINCIPLES.map((item) => (
          <li key={item.title} className="flex items-center gap-3 py-5 lg:px-6 lg:first:pl-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary">
              <Icon name={item.icon} className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-body font-semibold text-fg">{item.title}</span>
              <span className="block text-caption text-fg-secondary">{item.description}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
