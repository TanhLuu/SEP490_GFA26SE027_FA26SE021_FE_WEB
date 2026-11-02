/** Dialogs inherit host branding from the document and workspace presentation when available. */
export function getDialogPortalTarget(): HTMLElement {
  return document.querySelector<HTMLElement>('.association-workspace') ?? document.body;
}
