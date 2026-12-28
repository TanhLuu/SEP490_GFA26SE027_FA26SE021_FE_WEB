import { useState, type InvalidEvent } from 'react';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function messageFor(control: Control, label: string): string | undefined {
  if (control.validity.valueMissing) {
    const verb = control.matches('select, [type^="date"]') ? 'chọn' : 'nhập';
    return `Vui lòng ${verb} ${label.charAt(0).toLowerCase()}${label.slice(1)}.`;
  }
  return control.validity.typeMismatch && control.type === 'email'
    ? 'Email không hợp lệ.'
    : undefined;
}

/** Shows the browser's required and email checks as red text under the field, in our own wording. */
export function useFieldMessage(label: string, error?: string) {
  const [message, setMessage] = useState<string>();

  function onInvalid(event: InvalidEvent<Control>) {
    const control = event.currentTarget;
    const next = messageFor(control, label);
    if (!next) return;
    event.preventDefault();
    setMessage(next);
    const first = control.form?.querySelector('input:invalid, select:invalid, textarea:invalid');
    if (first === control) control.focus();
  }

  return { error: error ?? message, onInvalid, onInput: () => setMessage(undefined) };
}
