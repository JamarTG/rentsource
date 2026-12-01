import type { ChangeEvent, ComponentProps } from 'react';
import { decimalAmount, digitsOnly, formatJamaicanPhone } from '@/lib/inputs';
import { TextField } from './TextField';

type FieldProps = Omit<ComponentProps<typeof TextField>, 'type' | 'inputMode'>;

function sanitizing(clean: (value: string) => string, onChange: FieldProps['onChange']) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const cleaned = clean(event.target.value);
    if (cleaned !== event.target.value) event.target.value = cleaned;
    onChange?.(event);
  };
}

export function PhoneField({ onChange, placeholder = '876-555-1234', ...rest }: FieldProps) {
  return (
    <TextField
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      maxLength={12}
      placeholder={placeholder}
      adornment={
        <>
          <span aria-hidden="true">🇯🇲</span>
          <span>+1</span>
        </>
      }
      onChange={sanitizing(formatJamaicanPhone, onChange)}
    />
  );
}

export function AmountField({ onChange, ...rest }: FieldProps) {
  return (
    <TextField
      {...rest}
      type="text"
      inputMode="decimal"
      onChange={sanitizing(decimalAmount, onChange)}
    />
  );
}

export function WholeNumberField({ onChange, ...rest }: FieldProps) {
  return (
    <TextField
      {...rest}
      type="text"
      inputMode="numeric"
      onChange={sanitizing(digitsOnly, onChange)}
    />
  );
}
