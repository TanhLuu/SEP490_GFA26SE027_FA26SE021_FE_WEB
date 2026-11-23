import { forwardRef, useState } from 'react';
import { TextField, type TextFieldProps } from './TextField';

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <TextField
        ref={ref}
        {...props}
        type={visible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="off"
        trailing={
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-pressed={visible}
            aria-label={
              visible ? `Ẩn ${props.label.toLowerCase()}` : `Hiện ${props.label.toLowerCase()}`
            }
            className="mr-1.5 inline-flex min-h-7 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
          >
            {visible ? 'Ẩn' : 'Hiện'}
          </button>
        }
      />
    );
  },
);
