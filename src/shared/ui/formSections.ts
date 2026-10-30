import type { FormField } from './ManagementControls';

/** Adds presentation headings without changing field order, validation or submitted values. */
export function withFormSections(
  fields: FormField[],
  sections: Record<string, string>,
): FormField[] {
  return fields.map((field) => ({ ...field, section: sections[field.key] ?? field.section }));
}
