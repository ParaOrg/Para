import { TextField } from '@/design-system/primitives/text-field';

interface EmailFieldProps {
  value: string;
  onChange: (email: string) => void;
  /** Marked wrong, its message being under another field. */
  isInvalid?: boolean;
  error?: string;
}

/** The account's email, the first field of signing in and of asking for a reset link. */
export function EmailField({ value, onChange, isInvalid, error }: EmailFieldProps) {
  return (
    <TextField
      label="Email"
      type="email"
      onClear={() => onChange('')}
      required
      autoComplete="email"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      isInvalid={isInvalid}
      error={error}
    />
  );
}
