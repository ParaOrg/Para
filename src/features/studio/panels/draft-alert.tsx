import { useEffect, useRef } from 'react';

import { PanelNote } from '../common/panel-note';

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
  /** It was kept: a pass, not a problem. */
  isKept?: boolean;
}

/**
 * Why an approval, a discard or an unpublish did nothing, and what can be done about it (the
 * studio's Figma, E7 and E8). The fields can run long, so what failed is scrolled into view as it
 * appears, the focus left where it is.
 */
export function DraftAlert({
  error,
  onKeep,
  isKeeping = false,
  onRetry,
  keepNotice = null,
  isKept = false,
}: DraftAlertProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  const keep = onKeep && {
    label: isKeeping ? 'Keeping…' : 'Keep my draft',
    onPress: onKeep,
    isDisabled: isKeeping,
  };
  const retry = onRetry && { label: 'Try again', onPress: onRetry };
  return (
    <>
      {error && (
        <div ref={ref} className="shrink-0">
          <PanelNote tone={onRetry ? 'warning' : 'problem'} role="alert" action={keep ?? retry}>
            {error}
          </PanelNote>
        </div>
      )}
      {/* Stays on the page, empty or not, so a screen reader hears the notice arrive; out of the
          flow while there is nothing to see, so the form's gaps stay as they were. */}
      <div role="status" className={keepNotice ? 'shrink-0' : 'sr-only'}>
        {keepNotice && (
          <PanelNote tone={isKept ? 'passed' : 'problem'} role="presentation">
            {keepNotice}
          </PanelNote>
        )}
      </div>
    </>
  );
}
