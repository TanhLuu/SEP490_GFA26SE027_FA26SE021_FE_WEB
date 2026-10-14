export interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}

/**
 * Tiêu đề khối phong cách Executive Association với font Serif.
 */
export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center font-serif">
      {eyebrow && (
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-700 dark:text-[#45E6FF]">
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {eyebrow}
        </span>
      )}
      <h2
        id={id}
        className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]"
      >
        {title}
      </h2>
      {description && (
        <p className="mx-auto mt-5 max-w-xl text-sm font-normal leading-[1.8] text-slate-600 dark:text-slate-300 sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}
