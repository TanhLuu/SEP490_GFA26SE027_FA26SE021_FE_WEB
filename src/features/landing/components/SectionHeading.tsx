import { motion } from 'framer-motion';
import { useLandingTheme } from '../context/ThemeContext';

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
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';

  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className={`text-xs font-semibold uppercase tracking-wide ${
            isDark ? 'text-sky-300' : 'text-sky-700'
          }`}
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
        className={`mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl ${
          isDark ? 'text-slate-100' : 'text-slate-900'
        }`}
      >
        {title}
      </motion.h2>

      {description && (
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: eyebrow ? 0.2 : 0.1 }}
          className={`mt-4 text-base leading-relaxed sm:text-lg ${
            isDark ? 'text-slate-300' : 'text-slate-700'
          }`}
        >
          {description}
        </motion.p>
      )}
    </div>
  );
}
