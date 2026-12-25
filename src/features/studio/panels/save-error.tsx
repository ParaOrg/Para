import { useEffect, useRef } from 'react';

interface SaveErrorProps {
  message: string;
  /** A draft is stored for what is on screen, so the footer's Publish reads Approve (SaveFooter). */
  hasDraft: boolean;
}

/**
 * Why a form's save was refused or failed, under its fields. The fields above can run long
 * (the babaan guide open under the fields), so the message is scrolled into view as it appears
 * or changes, the nearest way and with the focus left where it is: the alert role reads it out.
 * A message that says to press Publish again names the button as it is there now.
 */
export function SaveError({ message, hasDraft }: SaveErrorProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);
  return (
    <p ref={ref} role="alert" className="text-sm text-content-error">
      {hasDraft ? message.replace('ress Publish again', 'ress Approve again') : message}
    </p>
  );
}
