import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ReloadIcon } from '@/shared/ui/route-icons';

import { MAP_LOADER_FAILURE_ID, MAP_LOADER_ID } from './page-loader';

interface MapFailureActionsProps {
  /** The studio's diagnostics for an editor, under Try again; nothing for a commuter. */
  details?: ReactNode;
}

/**
 * Try again, under the map loader's failure words (map-loader-markup.ts), which MapView puts
 * there when nothing could load. It reloads the page: nothing on the screen is lost, and the
 * app's own files are fetched again too. Focus moves to it as it comes only if focus was nowhere
 * (or in the loader), so a keyboard or a screen reader is at the one thing to do; someone typing
 * in a field keeps their place, and hears the failure from its alert. The words describe it.
 */
export function MapFailureActions({ details }: MapFailureActionsProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Syncs with the DOM: Button takes no ref, so its <button> is found in the wrapper.
  useEffect(() => {
    const focused = document.activeElement;
    const loader = ref.current?.closest(`#${MAP_LOADER_ID}`);
    const isFocusFree = !focused || focused === document.body || !!loader?.contains(focused);
    if (isFocusFree) ref.current?.querySelector('button')?.focus();
  }, []);

  return (
    <div ref={ref} className="contents">
      <Button
        variant="primary"
        label="Try again"
        firstIcon={<ReloadIcon />}
        aria-describedby={MAP_LOADER_FAILURE_ID}
        onClick={() => window.location.reload()}
      />
      {details}
    </div>
  );
}
