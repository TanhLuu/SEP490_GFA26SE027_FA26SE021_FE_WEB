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
            className="mr-1 inline-flex min-h-7 items-center justify-center rounded-none px-2 font-sans text-[10px] font-medium uppercase tracking-wider text-[#647890] transition-colors hover:bg-[#EBF2FE] hover:text-[#1A56DB]"
          >
            {visible ? 'Ẩn' : 'Hiện'}
          </button>
        }
      />
    );
  },
);
