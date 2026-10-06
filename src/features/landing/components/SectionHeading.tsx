export interface SectionHeadingProps {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  align?: 'center' | 'left';
}

/** Section title block; `id` is referenced by the section's aria-labelledby. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = 'center',
}: SectionHeadingProps) {
  const isCenter = align === 'center';
  return (
    <div className={isCenter ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      <span className="inline-flex items-center gap-1.5 rounded-pill border border-primary/20 bg-primary-subtle px-3 py-1 text-caption font-semibold text-primary">
        {eyebrow}
      </span>
      <h2 id={id} className="mt-3 text-h2 font-bold tracking-tight text-fg md:text-h1">
        {title}
      </h2>
      {description ? (
        <p className="mt-3 text-body-lg text-fg-secondary leading-relaxed">{description}</p>
      ) : null}
    </div>
  );
}
