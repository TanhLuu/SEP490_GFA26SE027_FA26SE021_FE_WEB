import { motion } from 'framer-motion';

export interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}

/**
 * Standardized Section Heading matching mockup-matchmaker-magic
 */
export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400"
        >
          {eyebrow}
        </motion.p>
      )}

      <motion.h2
        id={id}
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay: eyebrow ? 0.1 : 0 }}
        className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight"
      >
        {title}
      </motion.h2>

      {description && (
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: eyebrow ? 0.2 : 0.1 }}
          className="mt-5 text-base sm:text-lg text-slate-300/90 leading-relaxed font-normal"
        >
          {description}
        </motion.p>
      )}
    </div>
  );
}