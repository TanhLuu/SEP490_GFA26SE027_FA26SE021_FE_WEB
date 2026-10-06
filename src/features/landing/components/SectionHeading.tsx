export interface SectionHeadingProps {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
}

/** Section title block; `id` is referenced by the section's aria-labelledby. */
export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-caption font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-h2 text-fg md:text-h1">
        {title}
      </h2>
      {description ? <p className="mt-3 text-body-lg text-fg-secondary">{description}</p> : null}
    </div>
  );
}
