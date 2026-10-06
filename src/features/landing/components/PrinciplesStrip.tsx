import { Icon } from '@/shared/ui';
import { PRINCIPLES } from '../model/landingContent';

/** Product principles directly under the hero highlighting core platform qualities. */
export function PrinciplesStrip() {
  return (
    <section aria-label="Nguyên tắc sản phẩm" className="border-b border-border bg-surface">
      <ul className="mx-auto grid w-full max-w-6xl grid-cols-1 divide-y divide-border px-4 sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-border md:px-6 lg:grid-cols-4 lg:px-8">
        {PRINCIPLES.map((item) => (
          <li
            key={item.title}
            className="flex items-start gap-3.5 bg-surface py-5 sm:p-5 lg:py-6 transition-colors hover:bg-subtle/50"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary border border-primary/20">
              <Icon name={item.icon} className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-body font-semibold text-fg">{item.title}</span>
              <span className="mt-0.5 block text-caption text-fg-secondary leading-normal">
                {item.description}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
