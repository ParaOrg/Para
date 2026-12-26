import { useEffect, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { BusyButton } from '../common/busy-button';

interface DraftAlertProps {
  /** Why the last press did nothing, in the editor's words; null when nothing failed. */
  error: string | null;
  /** Keep my draft, offered when an approval of the editor's own draft was refused as stale. */
  onKeep?: () => void;
  isKeeping?: boolean;
  /** Try again, offered when what an approval depends on could not be read. */
  onRetry?: () => void;
  /** What Keep my draft did: kept, or why not. */
  keepNotice?: string | null;
}

/**
 * The sidebar's alert under its form: why a save, an approval or a discard did nothing, and on a
 * stale draft Keep my draft beside it. The fields above can run long, so what failed is scrolled into
 * view as it appears, the focus left where it is. Keep my draft and Try again are a look for now, until the
 * owner designs them.
 */
export function DraftAlert({
  error,
  onKeep,
  isKeeping = false,
  onRetry,
  keepNotice = null,
}: DraftAlertProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  // The status region stays mounted, empty or not, so a screen reader hears the kept notice arrive;
  // out of the flow (sr-only) while there is nothing to see, so the form's gaps stay as they were.
  const status = (
    <p role="status" className={keepNotice ? 'text-sm text-content-secondary' : 'sr-only'}>
      {keepNotice}
    </p>
  );
  if (!error && !keepNotice) return status;
  return (
    <div ref={ref} className="flex flex-col items-start gap-2">
      {error && (
        <p role="alert" className="text-sm text-content-error">
          {error}
        </p>
      )}
      {error && onKeep && (
        <BusyButton
          isBusy={isKeeping}
          variant="secondary"
          size="small"
          label={isKeeping ? 'Keeping…' : 'Keep my draft'}
          onClick={onKeep}
          disabled={isKeeping}
        />
      )}
      {error && onRetry && (
        <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
      )}
      {status}
    </div>
  );
}
