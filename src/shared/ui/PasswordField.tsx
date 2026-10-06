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
            className="mr-1 inline-flex min-h-9 min-w-11 items-center justify-center rounded-sm px-2 text-caption font-semibold text-primary hover:bg-primary-subtle"
          >
            {visible ? 'Ẩn' : 'Hiện'}
          </button>
        }
      />
    );
  },
);
