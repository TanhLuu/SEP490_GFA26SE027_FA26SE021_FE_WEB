/** Keep portaled dialogs inside the active association theme scope when one is mounted. */
export function getDialogPortalTarget(): HTMLElement {
  return document.querySelector<HTMLElement>('.association-workspace') ?? document.body;
}
