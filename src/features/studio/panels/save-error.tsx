import { useEffect, useRef } from 'react';

interface SaveErrorProps {
  message: string;
}

/**
 * Why the save panel's save was refused or failed, under its fields. The fields above can run long
 * (the babaan guide open under Destination), so the message is scrolled into view as it appears
 * or changes, the nearest way and with the focus left where it is: the alert role reads it out.
 */
export function SaveError({ message }: SaveErrorProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);
  return (
    <p ref={ref} role="alert" className="text-sm text-content-error">
      {message}
    </p>
  );
}
