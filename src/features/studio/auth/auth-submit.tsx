import { BusyButton } from '../panels/busy-button';

interface AuthSubmitProps {
  label: string;
  /** What it reads while the answer is on its way. */
  busyLabel: string;
  isBusy: boolean;
  /** False while Turnstile has not answered yet. */
  isReady?: boolean;
}

/** The submit of a sign-in or a password form. */
export function AuthSubmit({ label, busyLabel, isBusy, isReady = true }: AuthSubmitProps) {
  return (
    <BusyButton
      isBusy={isBusy}
      type="submit"
      variant="primary"
      label={isBusy ? busyLabel : label}
      disabled={isBusy || !isReady}
    />
  );
}
